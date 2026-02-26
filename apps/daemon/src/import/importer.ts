/**
 * Orchestrates task import: parse content, validate, create tasks in DB,
 * and resolve intra-batch dependencies.
 */

import type { ParsedTask } from "./markdown-parser.js";
import { parseMarkdownTasks } from "./markdown-parser.js";
import { parseYamlTasks } from "./yaml-parser.js";

export interface ImportResult {
  created: number;
  skipped: number;
  errors: Array<{ title: string; error: string }>;
  tasks: Array<{ id: string; title: string }>;
}

export interface ImportTaskStore {
  createTask(data: Record<string, unknown>): Promise<{ id: string; title: string }>;
  addDependency(taskId: string, dependsOnTaskId: string): Promise<void>;
}

export function parseTasks(
  format: "markdown" | "yaml",
  content: string,
): ParsedTask[] {
  switch (format) {
    case "markdown":
      return parseMarkdownTasks(content);
    case "yaml":
      return parseYamlTasks(content);
  }
}

export async function importTasks(
  store: ImportTaskStore,
  projectId: string,
  format: "markdown" | "yaml",
  content: string,
): Promise<ImportResult> {
  const parsed = parseTasks(format, content);

  const result: ImportResult = {
    created: 0,
    skipped: 0,
    errors: [],
    tasks: [],
  };

  if (parsed.length === 0) {
    return result;
  }

  // Phase 1: Create all tasks, collecting the mapping from local id -> DB id
  const idMap = new Map<string, string>();

  for (const task of parsed) {
    if (!task.title.trim()) {
      result.skipped++;
      continue;
    }

    try {
      const created = await store.createTask({
        projectId,
        title: task.title,
        description: task.description,
        priority: task.priority,
        status: "open",
        acceptanceCriteria: task.acceptanceCriteria,
      });

      idMap.set(task.id, created.id);
      result.created++;
      result.tasks.push({ id: created.id, title: created.title });
    } catch (err) {
      result.errors.push({
        title: task.title,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // Phase 2: Resolve dependencies within the batch
  for (const task of parsed) {
    const taskDbId = idMap.get(task.id);
    if (!taskDbId || task.deps.length === 0) continue;

    for (const depId of task.deps) {
      const depDbId = idMap.get(depId);
      if (!depDbId) continue; // dep not in this batch — skip silently

      try {
        await store.addDependency(taskDbId, depDbId);
      } catch (err) {
        result.errors.push({
          title: task.title,
          error: `Failed to add dependency on "${depId}": ${err instanceof Error ? err.message : String(err)}`,
        });
      }
    }
  }

  return result;
}
