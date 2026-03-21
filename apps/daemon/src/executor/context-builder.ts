import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import pino from "pino";
import type { Logger } from "../logger.js";

// --- Types matching DB schema (packages/db/src/schema.ts) ---

export interface ProjectRecord {
  id: string;
  name: string;
  description: string | null;
  repoPath: string;
  config: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface TaskInput {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  workflowType: string;
  acceptanceCriteria: string | null;
  assignedTo: string | null;
}

export interface AgentContext {
  systemPrompt: string;
  taskPrompt: string;
  workspacePath: string;
  rules?: string[];
  injectedSkillIds?: string[];
}

export interface ContextBuilder {
  build(task: TaskInput, project: ProjectRecord): Promise<AgentContext>;
}

// --- Implementation ---

async function readClaudeMd(repoPath: string): Promise<string | null> {
  try {
    const content = await readFile(join(repoPath, "CLAUDE.md"), "utf-8");
    return content;
  } catch {
    return null;
  }
}

function buildSystemPrompt(
  project: ProjectRecord,
  claudeMd: string | null,
): string {
  const parts: string[] = [];

  parts.push(
    `You are an autonomous AI development agent working on the project "${project.name}".`,
  );

  if (project.description) {
    parts.push(`Project description: ${project.description}`);
  }

  parts.push(`Workspace path: ${project.repoPath}`);

  if (claudeMd) {
    parts.push("");
    parts.push("# Project Instructions (CLAUDE.md)");
    parts.push("");
    parts.push(claudeMd);
  }

  // Project conventions from config
  const config = project.config;
  if (config && Object.keys(config).length > 0) {
    const conventions = extractConventions(config);
    if (conventions.length > 0) {
      parts.push("");
      parts.push("# Project Conventions");
      parts.push("");
      for (const conv of conventions) {
        parts.push(`- ${conv}`);
      }
    }
  }

  // Reference instructions for async context loading
  parts.push("");
  parts.push("# Async Context");
  parts.push("");
  parts.push(
    "You may retrieve additional context during execution if needed:",
  );
  parts.push(
    "- Git history: Use `git log` to understand recent changes in relevant files.",
  );
  parts.push(
    "- File search: Use `find` or `grep` to locate relevant code patterns.",
  );
  parts.push(
    "- Knowledge base: The project knowledge store may contain decisions and prior conversations relevant to your task.",
  );

  return parts.join("\n");
}

function extractConventions(config: Record<string, unknown>): string[] {
  const conventions: string[] = [];

  if (typeof config["testCommand"] === "string") {
    conventions.push(`Test command: \`${config["testCommand"]}\``);
  }

  if (typeof config["buildCommand"] === "string") {
    conventions.push(`Build command: \`${config["buildCommand"]}\``);
  }

  if (typeof config["lintCommand"] === "string") {
    conventions.push(`Lint command: \`${config["lintCommand"]}\``);
  }

  if (typeof config["packageManager"] === "string") {
    conventions.push(`Package manager: ${config["packageManager"]}`);
  }

  if (typeof config["language"] === "string") {
    conventions.push(`Primary language: ${config["language"]}`);
  }

  return conventions;
}

function buildTaskPrompt(task: TaskInput): string {
  const parts: string[] = [];

  parts.push(`# Task: ${task.title}`);
  parts.push("");
  parts.push(`- ID: ${task.id}`);
  parts.push(`- Priority: ${task.priority}`);
  parts.push(`- Workflow: ${task.workflowType}`);

  if (task.description) {
    parts.push("");
    parts.push("## Description");
    parts.push("");
    parts.push(task.description);
  }

  if (task.acceptanceCriteria) {
    parts.push("");
    parts.push("## Acceptance Criteria");
    parts.push("");
    parts.push(task.acceptanceCriteria);
  }

  parts.push("");
  parts.push("## Instructions");
  parts.push("");
  parts.push(
    "1. Read and understand the task description and acceptance criteria above.",
  );
  parts.push("2. Explore the relevant code in the workspace.");
  parts.push("3. Implement the changes required.");
  parts.push("4. Verify your changes build and pass tests.");
  parts.push(
    "5. Do NOT run git commit, git add, or git push. The orchestrator handles committing and PR creation automatically.",
  );

  return parts.join("\n");
}

function extractRules(claudeMd: string | null): string[] | undefined {
  if (!claudeMd) return undefined;

  const rules: string[] = [];
  const lines = claudeMd.split("\n");

  let inCriticalSection = false;
  for (const line of lines) {
    if (/^##\s+Critical\s+Rules/i.test(line)) {
      inCriticalSection = true;
      continue;
    }
    if (inCriticalSection && /^##\s/.test(line) && !/^###/.test(line)) {
      inCriticalSection = false;
      continue;
    }
    if (inCriticalSection && /^###\s+/.test(line)) {
      rules.push(line.replace(/^###\s+/, "").trim());
    }
  }

  return rules.length > 0 ? rules : undefined;
}

export interface KnowledgeSearchFn {
  search(query: string, options?: { projectId?: string; limit?: number }): Promise<Array<{ entry: { type: string; content: string }; score: number }>>;
}

export interface SkillRegistryLike {
  matchForTask(taskDescription: string, projectId?: string): Promise<Array<{
    id: string;
    name: string;
    description: string | null;
    content: string;
    tags: string[] | null;
    autoInvocable: boolean;
    fileConstraints: string[] | null;
    verificationCommands: string[] | null;
    composedWith: string[] | null;
  }>>;
}

export interface SkillInvocationCallback {
  onSkillsInjected(taskId: string, skillIds: string[]): void;
}

export interface DNAStoreLike {
  get(projectId: string): Promise<{
    id: string;
    projectId: string;
    name: string;
    description: string | null;
    stack: string[];
    packageManager: string | null;
    testFramework: string | null;
    buildTool: string | null;
    language: string | null;
    monorepo: boolean;
    conventions: Record<string, unknown>;
  } | null>;
}

export interface AutoDevContext {
  projectId: string;
  projectName: string;
  dna?: {
    stack: string[];
    packageManager: string | null;
    testFramework: string | null;
    buildTool: string | null;
    language: string | null;
    monorepo: boolean;
    conventions: Record<string, unknown>;
  };
  task: {
    id: string;
    title: string;
    description: string | null;
    priority: string;
  };
}

function buildAutoDevContext(
  task: TaskInput,
  project: ProjectRecord,
  dna: NonNullable<Awaited<ReturnType<DNAStoreLike["get"]>>>,
): AutoDevContext {
  return {
    projectId: project.id,
    projectName: project.name,
    dna: {
      stack: dna.stack,
      packageManager: dna.packageManager,
      testFramework: dna.testFramework,
      buildTool: dna.buildTool,
      language: dna.language,
      monorepo: dna.monorepo,
      conventions: dna.conventions,
    },
    task: {
      id: task.id,
      title: task.title,
      description: task.description,
      priority: task.priority,
    },
  };
}

function buildDnaSystemPromptSection(dna: {
  stack: string[];
  packageManager: string | null;
  testFramework: string | null;
  buildTool: string | null;
  language: string | null;
  monorepo: boolean;
  conventions: Record<string, unknown>;
}): string {
  const parts: string[] = [];
  parts.push("# Project DNA");
  parts.push("");
  if (dna.language) parts.push(`- Language: ${dna.language}`);
  if (dna.packageManager) parts.push(`- Package manager: ${dna.packageManager}`);
  if (dna.buildTool) parts.push(`- Build tool: ${dna.buildTool}`);
  if (dna.testFramework) parts.push(`- Test framework: ${dna.testFramework}`);
  if (dna.stack.length > 0) parts.push(`- Stack: ${dna.stack.join(", ")}`);
  if (dna.monorepo) parts.push("- Monorepo: yes");
  if (Object.keys(dna.conventions).length > 0) {
    parts.push("- Conventions:");
    for (const [key, value] of Object.entries(dna.conventions)) {
      parts.push(`  - ${key}: ${typeof value === "string" ? value : JSON.stringify(value)}`);
    }
  }
  return parts.join("\n");
}

export function createContextBuilder(
  knowledgeSearch?: KnowledgeSearchFn,
  skillRegistry?: SkillRegistryLike,
  invocationCallback?: SkillInvocationCallback,
  log?: Logger,
  dnaStore?: DNAStoreLike,
): ContextBuilder {
  const ctxLog = log ?? pino({ name: "context-builder", level: "info" });
  return {
    async build(task: TaskInput, project: ProjectRecord): Promise<AgentContext> {
      ctxLog.debug({ taskId: task.id, projectId: project.id, projectName: project.name }, "Building agent context");
      const claudeMd = await readClaudeMd(project.repoPath);
      ctxLog.debug({ taskId: task.id, hasClaudeMd: !!claudeMd, claudeMdLength: claudeMd?.length ?? 0 }, "CLAUDE.md read");

      // Query knowledge base for relevant past context
      let knowledgeContext = "";
      if (knowledgeSearch && task.description) {
        try {
          const results = await knowledgeSearch.search(
            `${task.title} ${task.description ?? ""}`.trim(),
            { projectId: project.id, limit: 5 },
          );
          const relevant = results.filter((r) => r.score > 0.3);
          ctxLog.debug({ taskId: task.id, totalResults: results.length, relevantResults: relevant.length }, "Knowledge search completed");
          if (relevant.length > 0) {
            const items = relevant
              .map((r) => `- [${r.entry.type}] ${r.entry.content}`)
              .join("\n");
            if (items) {
              knowledgeContext = "\n\n# Relevant Past Context\n\nThe following past work may be relevant:\n" + items;
            }
          }
        } catch (err: unknown) {
          ctxLog.warn({ err, taskId: task.id }, "Knowledge search failed — proceeding without context");
        }
      }

      // Match skills relevant to this task
      let skillContext = "";
      const injectedSkillIds: string[] = [];
      if (skillRegistry && task.description) {
        try {
          const matched = await skillRegistry.matchForTask(
            `${task.title} ${task.description ?? ""}`.trim(),
            project.id,
          );
          // Filter to autoInvocable, limit to 3 to avoid prompt bloat
          const autoSkills = matched.filter(s => s.autoInvocable).slice(0, 3);
          ctxLog.debug({ taskId: task.id, totalMatched: matched.length, autoInvocable: autoSkills.length }, "Skill matching completed");
          if (autoSkills.length > 0) {
            const skillSections = autoSkills.map(s => {
              const parts: string[] = [`### ${s.name}`];
              if (s.description) parts.push(s.description);
              parts.push("");
              parts.push(s.content);
              if (s.fileConstraints && s.fileConstraints.length > 0) {
                parts.push("");
                parts.push(`**File constraints:** ${s.fileConstraints.join(", ")}`);
              }
              if (s.verificationCommands && s.verificationCommands.length > 0) {
                parts.push("");
                parts.push(`**Verification:** ${s.verificationCommands.join("; ")}`);
              }
              return parts.join("\n");
            });
            skillContext = "\n\n# Available Skills\n\nThe following skills are relevant to this task. Follow their guidance:\n\n" + skillSections.join("\n\n---\n\n");
            injectedSkillIds.push(...autoSkills.map(s => s.id));
            ctxLog.info({ taskId: task.id, skillIds: injectedSkillIds, skillNames: autoSkills.map(s => s.name) }, "Skills injected into agent context");
          }
        } catch (err: unknown) {
          ctxLog.warn({ err, taskId: task.id }, "Skill matching failed — proceeding without skills");
        }
      }

      if (injectedSkillIds.length > 0 && invocationCallback) {
        invocationCallback.onSkillsInjected(task.id, injectedSkillIds);
      }

      // Look up project DNA and inject auto-context
      let dnaContext = "";
      if (dnaStore) {
        try {
          const dna = await dnaStore.get(project.id);
          if (dna) {
            ctxLog.debug({ taskId: task.id, projectId: project.id, dnaId: dna.id }, "Project DNA found");

            // Build DNA section for system prompt
            dnaContext = "\n\n" + buildDnaSystemPromptSection(dna);

            // Write .autodev-context.json to workspace
            const autoDevCtx = buildAutoDevContext(task, project, dna);
            try {
              await writeFile(
                join(project.repoPath, ".autodev-context.json"),
                JSON.stringify(autoDevCtx, null, 2),
                "utf-8",
              );
              ctxLog.debug({ taskId: task.id, workspacePath: project.repoPath }, "Wrote .autodev-context.json");
            } catch (writeErr: unknown) {
              ctxLog.warn({ err: writeErr, taskId: task.id }, "Failed to write .autodev-context.json — proceeding without it");
            }
          } else {
            ctxLog.debug({ taskId: task.id, projectId: project.id }, "No project DNA found");
          }
        } catch (err: unknown) {
          ctxLog.warn({ err, taskId: task.id }, "DNA lookup failed — proceeding without DNA context");
        }
      }

      const systemPrompt = buildSystemPrompt(project, claudeMd) + knowledgeContext + skillContext + dnaContext;
      const taskPrompt = buildTaskPrompt(task);
      const rules = extractRules(claudeMd);

      ctxLog.info({
        taskId: task.id,
        systemPromptLength: systemPrompt.length,
        taskPromptLength: taskPrompt.length,
        rulesCount: rules?.length ?? 0,
        hasKnowledge: knowledgeContext.length > 0,
        injectedSkillCount: injectedSkillIds.length,
        hasDna: dnaContext.length > 0,
      }, "Agent context built");

      return {
        systemPrompt,
        taskPrompt,
        workspacePath: project.repoPath,
        rules,
        injectedSkillIds: injectedSkillIds.length > 0 ? injectedSkillIds : undefined,
      };
    },
  };
}
