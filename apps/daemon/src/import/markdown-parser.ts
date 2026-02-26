/**
 * Parses markdown task files into structured task objects.
 *
 * Expected format:
 *   # Epic: <name>       (optional grouping header)
 *   ## Task: <title>
 *   - Priority: high|medium|low
 *   - Deps: dep-1, dep-2
 *   - Description: <text>
 *   - Criteria:
 *     - criterion 1
 *     - criterion 2
 */

export interface ParsedTask {
  id: string;
  title: string;
  priority: "low" | "medium" | "high";
  deps: string[];
  description: string | null;
  acceptanceCriteria: string | null;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function parseMarkdownTasks(content: string): ParsedTask[] {
  const tasks: ParsedTask[] = [];
  const lines = content.split("\n");

  let currentTask: ParsedTask | null = null;
  let inCriteria = false;
  let criteriaLines: string[] = [];

  function flushTask() {
    if (!currentTask) return;
    if (criteriaLines.length > 0) {
      currentTask.acceptanceCriteria = criteriaLines.join("\n");
    }
    tasks.push(currentTask);
    currentTask = null;
    inCriteria = false;
    criteriaLines = [];
  }

  for (const line of lines) {
    const trimmed = line.trim();

    // ## Task: <title>
    const taskMatch = trimmed.match(/^##\s+(?:Task:\s*)?(.+)$/);
    if (taskMatch) {
      flushTask();
      const title = taskMatch[1]!.trim();
      currentTask = {
        id: slugify(title),
        title,
        priority: "medium",
        deps: [],
        description: null,
        acceptanceCriteria: null,
      };
      inCriteria = false;
      continue;
    }

    // # Epic header — just flush any current task; epics are informational
    if (trimmed.startsWith("# ")) {
      flushTask();
      continue;
    }

    if (!currentTask) continue;

    // Criteria sub-items (indented bullets under "- Criteria:")
    if (inCriteria) {
      const criterionMatch = trimmed.match(/^-\s+(.+)$/);
      if (criterionMatch && (line.startsWith("  ") || line.startsWith("\t"))) {
        criteriaLines.push(`- ${criterionMatch[1]!.trim()}`);
        continue;
      }
      // Non-indented line or non-bullet ends criteria collection
      if (trimmed === "") continue;
      inCriteria = false;
    }

    // - Priority: <value>
    const priorityMatch = trimmed.match(/^-\s+Priority:\s*(.+)$/i);
    if (priorityMatch) {
      const val = priorityMatch[1]!.trim().toLowerCase();
      if (val === "low" || val === "medium" || val === "high") {
        currentTask.priority = val;
      }
      continue;
    }

    // - Deps: <comma-separated>
    const depsMatch = trimmed.match(/^-\s+Deps?:\s*(.+)$/i);
    if (depsMatch) {
      currentTask.deps = depsMatch[1]!
        .split(",")
        .map((d) => slugify(d.trim()))
        .filter(Boolean);
      continue;
    }

    // - Description: <text>
    const descMatch = trimmed.match(/^-\s+Description:\s*(.+)$/i);
    if (descMatch) {
      currentTask.description = descMatch[1]!.trim();
      continue;
    }

    // - Criteria: (start of criteria list)
    const criteriaStart = trimmed.match(/^-\s+Criteria:\s*$/i);
    if (criteriaStart) {
      inCriteria = true;
      criteriaLines = [];
      continue;
    }

    // - Criteria: with inline items on same line (single criterion)
    const criteriaInline = trimmed.match(/^-\s+Criteria:\s+(.+)$/i);
    if (criteriaInline) {
      currentTask.acceptanceCriteria = `- ${criteriaInline[1]!.trim()}`;
      continue;
    }
  }

  flushTask();
  return tasks;
}
