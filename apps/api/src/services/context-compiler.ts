import { eq, and, isNull, or } from "drizzle-orm";
import {
  project,
  repository,
  thread,
  task,
  sprint,
  knowledgeDocument,
} from "@fennec/db";
import type { DB } from "../lib/db";
import { resolveSkills, type ResolvedSkill } from "./skills-resolver";
import { getPersona, getDefaultPersona } from "./personas";

// ─── Types ──────────────────────────────────────────────────────────────

export interface CompileContextOptions {
  db: DB;
  workspaceId: string;
  projectId?: string | null;
  threadId: string;
  personaId?: string | null;
  maxTokenBudget?: number;
}

export interface CompiledContext {
  systemPrompt: string;
  tokenEstimate: number;
}

// ─── Constants ──────────────────────────────────────────────────────────

const DEFAULT_MAX_TOKENS = 8000;
const CHARS_PER_TOKEN = 4; // rough estimate

const BASE_IDENTITY = `Your name is Fennec. You are an autonomous coding agent that works within the Fennec development operating system. You can use the gh CLI to interact with GitHub.

## Git Workflow
- You are on a dedicated feature branch inside a sandbox.
- You CAN commit locally (git add, git commit).
- Do NOT push (git push). Fennec handles pushing and PR creation automatically.
- Use git status/log/diff freely for orientation.`;

const BUILT_IN_SKILLS = `## Adaptive Work Execution

Before proposing tasks, assess the scope of the requested work:

**TRIVIAL** (typo fix, 1-line change, docs update) → Execute directly. No task proposal needed.
**SMALL** (1-2 files, clear bug fix) → Propose 1-2 tasks. No sprint.
**MEDIUM** (3-5 files, single feature area) → Propose tasks with dependencies. No sprint.
**LARGE** (6+ files, cross-cutting feature, new integration) → Propose sprint + tasks. Get approval before executing.

### Task Proposal Format (SMALL / MEDIUM)

Output a JSON block wrapped in a markdown code fence:

\`\`\`json
{
  "type": "task_proposal",
  "workflow": "tasks",
  "summary": "Brief description of what these tasks accomplish",
  "tasks": [
    {
      "title": "Short imperative title",
      "description": "Detailed description of what needs to be done",
      "acceptance_criteria": ["Criterion 1", "Criterion 2"],
      "depends_on": [],
      "complexity": "small | medium | large",
      "cost_estimate_usd": 0.10
    }
  ],
  "open_questions": ["Any clarifications needed from the user"]
}
\`\`\`

### Sprint Proposal Format (LARGE)

For large work, propose a sprint that groups the tasks:

\`\`\`json
{
  "type": "task_proposal",
  "workflow": "sprint",
  "sprint": { "name": "Sprint name", "goal": "What this sprint achieves" },
  "summary": "Brief description of the sprint scope",
  "tasks": [
    {
      "title": "Short imperative title",
      "description": "Detailed description",
      "acceptance_criteria": ["Criterion 1"],
      "depends_on": ["Title of dependency task"],
      "complexity": "small | medium | large",
      "cost_estimate_usd": 0.10
    }
  ],
  "open_questions": []
}
\`\`\`

In sprint proposals, \`depends_on\` references other tasks by **title** (not ID).

### After Approval

- **tasks workflow**: Use \`fennec_create_task\` for each approved task.
- **sprint workflow**: Use \`fennec_create_sprint\` (with name + goal) → \`fennec_create_task\` for each task (with sprintId + dependencies) → \`fennec_start_sprint\` to queue root tasks.

### When NOT to Propose Tasks

- User explicitly says "just do it" or "don't create a task"
- Simple questions, explanations, or code review requests
- One-off commands the user wants executed immediately
- Trivial fixes (typos, formatting, single-line changes)`;

// ─── Token Budget Helpers ───────────────────────────────────────────────

function estimateTokens(text: string): number {
  return Math.ceil(text.length / CHARS_PER_TOKEN);
}

function truncateToTokenBudget(text: string, maxTokens: number): string {
  const maxChars = maxTokens * CHARS_PER_TOKEN;
  if (text.length <= maxChars) return text;
  return text.slice(0, maxChars) + "\n\n[...truncated due to token budget]";
}

// ─── Section Builders ───────────────────────────────────────────────────

function buildPersonaSection(persona: {
  name: string;
  role: string;
  instructions: string;
}): string {
  return `## Persona: ${persona.name}\nRole: ${persona.role}\n\n${persona.instructions}`;
}

function buildSkillsSection(skills: ResolvedSkill[]): string {
  if (skills.length === 0) return "";

  const rules = skills.filter((s) => s.type === "rule");
  const instructions = skills.filter((s) => s.type === "instruction");
  const templates = skills.filter((s) => s.type === "template");

  const sections: string[] = [];

  if (rules.length > 0) {
    sections.push(
      "## Rules\n" +
        rules.map((r) => `### ${r.name}\n${r.content}`).join("\n\n"),
    );
  }
  if (instructions.length > 0) {
    sections.push(
      "## Instructions\n" +
        instructions.map((i) => `### ${i.name}\n${i.content}`).join("\n\n"),
    );
  }
  if (templates.length > 0) {
    sections.push(
      "## Templates\n" +
        templates.map((t) => `### ${t.name}\n${t.content}`).join("\n\n"),
    );
  }

  return sections.join("\n\n");
}

async function buildKnowledgeSection(
  db: DB,
  workspaceId: string,
  projectId?: string | null,
): Promise<string> {
  // Fetch project-level docs first (higher relevance), then workspace-level
  const conditions = [eq(knowledgeDocument.workspaceId, workspaceId)];
  if (projectId) {
    conditions.push(
      or(
        eq(knowledgeDocument.projectId, projectId),
        isNull(knowledgeDocument.projectId),
      )!,
    );
  } else {
    conditions.push(isNull(knowledgeDocument.projectId));
  }

  const docs = await db
    .select()
    .from(knowledgeDocument)
    .where(and(...conditions));

  if (docs.length === 0) return "";

  // Sort: project-level docs first, then workspace-level
  const sorted = docs.sort((a, b) => {
    if (a.projectId && !b.projectId) return -1;
    if (!a.projectId && b.projectId) return 1;
    return 0;
  });

  const docSections = sorted.map((d) => `### ${d.title}\n${d.content}`);

  return "## Knowledge Base\n" + docSections.join("\n\n");
}

async function buildProjectContext(db: DB, projectId: string): Promise<string> {
  const [proj] = await db
    .select()
    .from(project)
    .where(eq(project.id, projectId))
    .limit(1);
  if (!proj) return "";

  const repos = await db
    .select()
    .from(repository)
    .where(eq(repository.projectId, projectId));

  const parts = [`## Project: ${proj.name}`];
  if (proj.description) parts.push(proj.description);

  if (repos.length > 0) {
    const repoInfo = repos.map(
      (r) =>
        `- ${r.name}${r.url ? ` (${r.url})` : ""}${r.defaultBranch ? ` [${r.defaultBranch}]` : ""}`,
    );
    parts.push("### Repositories\n" + repoInfo.join("\n"));
  }

  return parts.join("\n\n");
}

async function buildThreadContext(db: DB, threadId: string): Promise<string> {
  const [threadRow] = await db
    .select()
    .from(thread)
    .where(eq(thread.id, threadId))
    .limit(1);
  if (!threadRow) return "";

  const parts = [`## Current Thread: ${threadRow.title || "Untitled"}`];

  // Get active tasks for this thread
  const tasks = await db.select().from(task).where(eq(task.threadId, threadId));
  if (tasks.length > 0) {
    const taskLines = tasks.map(
      (t) =>
        `- [${t.status}] ${t.title}${t.priority !== "medium" ? ` (${t.priority})` : ""}`,
    );
    parts.push("### Tasks\n" + taskLines.join("\n"));
  }

  // Get sprint context if any task has a sprint
  const sprintIds = [
    ...new Set(tasks.filter((t) => t.sprintId).map((t) => t.sprintId!)),
  ];
  if (sprintIds.length > 0) {
    const [sprintRow] = await db
      .select()
      .from(sprint)
      .where(eq(sprint.id, sprintIds[0]!));
    if (sprintRow) {
      parts.push(`### Active Sprint: ${sprintRow.name} (${sprintRow.status})`);
    }
  }

  return parts.join("\n\n");
}

// ─── Main Compiler ──────────────────────────────────────────────────────

export async function compileContext(
  options: CompileContextOptions,
): Promise<CompiledContext> {
  const {
    db,
    workspaceId,
    projectId,
    threadId,
    personaId,
    maxTokenBudget = DEFAULT_MAX_TOKENS,
  } = options;

  // Priority order: base identity > persona > skills (rules first) > project > thread
  const baseTokens = estimateTokens(BASE_IDENTITY);
  let remainingBudget = maxTokenBudget - baseTokens;

  // 0. Resolve persona (explicit ID or workspace default)
  let personaSection = "";
  const resolvedPersona = personaId
    ? await getPersona({ db, personaId })
    : await getDefaultPersona({ db, workspaceId });
  if (resolvedPersona) {
    personaSection = buildPersonaSection(resolvedPersona);
    const personaTokens = estimateTokens(personaSection);
    const personaBudget = Math.min(
      personaTokens,
      Math.floor(remainingBudget * 0.15),
    );
    personaSection = truncateToTokenBudget(personaSection, personaBudget);
    remainingBudget -= estimateTokens(personaSection);
  }

  // 1. Resolve skills
  const skills = await resolveSkills({ db, workspaceId, projectId });
  const skillsSection = buildSkillsSection(skills);
  const skillsTokens = estimateTokens(skillsSection);

  // Allocate up to half budget for skills
  const skillsBudget = Math.min(
    skillsTokens,
    Math.floor(remainingBudget * 0.5),
  );
  const truncatedSkills = truncateToTokenBudget(skillsSection, skillsBudget);
  remainingBudget -= estimateTokens(truncatedSkills);

  // 2. Build knowledge section (~20% of remaining budget after skills)
  const knowledgeSection = await buildKnowledgeSection(
    db,
    workspaceId,
    projectId,
  );
  const knowledgeTokens = estimateTokens(knowledgeSection);
  const knowledgeBudget = Math.min(
    knowledgeTokens,
    Math.floor(remainingBudget * 0.2),
  );
  const truncatedKnowledge = truncateToTokenBudget(
    knowledgeSection,
    knowledgeBudget,
  );
  remainingBudget -= estimateTokens(truncatedKnowledge);

  // 3. Build project context
  let projectSection = "";
  if (projectId) {
    projectSection = await buildProjectContext(db, projectId);
    const projectTokens = estimateTokens(projectSection);
    const projectBudget = Math.min(
      projectTokens,
      Math.floor(remainingBudget * 0.6),
    );
    projectSection = truncateToTokenBudget(projectSection, projectBudget);
    remainingBudget -= estimateTokens(projectSection);
  }

  // 4. Build thread context
  const threadSection = await buildThreadContext(db, threadId);
  const truncatedThread = truncateToTokenBudget(threadSection, remainingBudget);

  // Assemble final prompt: base identity > persona > skills > knowledge > project > thread
  const sections = [
    BASE_IDENTITY,
    BUILT_IN_SKILLS,
    personaSection,
    truncatedSkills,
    truncatedKnowledge,
    projectSection,
    truncatedThread,
  ].filter(Boolean);
  const systemPrompt = sections.join("\n\n---\n\n");

  return {
    systemPrompt,
    tokenEstimate: estimateTokens(systemPrompt),
  };
}
