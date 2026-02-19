import { eq, and, isNull, or, asc } from "drizzle-orm";
import {
  project,
  repository,
  thread,
  task,
  sprint,
  knowledgeDocument,
  skill,
  persona,
} from "@fennec/db";
import type { DB } from "../lib/db";
import type { JobRunner, JobPayload } from "../job-runner";

// ─── Types ──────────────────────────────────────────────────────────────

export interface CompileContextPayload {
  requestId: string;
  threadId: string;
  workspaceId: string;
  projectId?: string | null;
  personaId?: string | null;
  replyChannel: string;
  timestamp?: string;
}

export interface CompiledContext {
  systemPrompt: string;
  tokenEstimate: number;
}

interface ResolvedSkill {
  name: string;
  slug: string;
  type: "instruction" | "rule" | "template";
  content: string;
}

// ─── Constants ──────────────────────────────────────────────────────────

const DEFAULT_MAX_TOKENS = 8000;
const CHARS_PER_TOKEN = 4;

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

// ─── Inline Resolvers ────────────────────────────────────────────────────

async function resolveSkills({
  db,
  workspaceId,
  projectId,
}: {
  db: DB;
  workspaceId: string;
  projectId?: string | null;
}): Promise<ResolvedSkill[]> {
  const workspaceSkills = await db
    .select()
    .from(skill)
    .where(
      and(
        eq(skill.workspaceId, workspaceId),
        eq(skill.isActive, true),
        isNull(skill.projectId),
      ),
    )
    .orderBy(asc(skill.sortOrder));

  let projectSkills: typeof workspaceSkills = [];
  if (projectId) {
    projectSkills = await db
      .select()
      .from(skill)
      .where(
        and(
          eq(skill.workspaceId, workspaceId),
          eq(skill.projectId, projectId),
          eq(skill.isActive, true),
        ),
      )
      .orderBy(asc(skill.sortOrder));
  }

  const slugMap = new Map<string, ResolvedSkill>();
  for (const s of workspaceSkills) {
    slugMap.set(s.slug, {
      name: s.name,
      slug: s.slug,
      type: s.type,
      content: s.content,
    });
  }
  for (const s of projectSkills) {
    slugMap.set(s.slug, {
      name: s.name,
      slug: s.slug,
      type: s.type,
      content: s.content,
    });
  }

  return Array.from(slugMap.values());
}

async function getDefaultPersona({
  db,
  workspaceId,
}: {
  db: DB;
  workspaceId: string;
}) {
  const [row] = await db
    .select()
    .from(persona)
    .where(
      and(eq(persona.workspaceId, workspaceId), eq(persona.isDefault, true)),
    )
    .limit(1);
  return row;
}

async function getPersonaById({
  db,
  personaId,
}: {
  db: DB;
  personaId: string;
}) {
  const [row] = await db
    .select()
    .from(persona)
    .where(eq(persona.id, personaId))
    .limit(1);
  return row;
}

// ─── Section Builders ───────────────────────────────────────────────────

function buildPersonaSection(p: {
  name: string;
  role: string;
  instructions: string;
}): string {
  return `## Persona: ${p.name}\nRole: ${p.role}\n\n${p.instructions}`;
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

  const tasks = await db.select().from(task).where(eq(task.threadId, threadId));
  if (tasks.length > 0) {
    const taskLines = tasks.map(
      (t) =>
        `- [${t.status}] ${t.title}${t.priority !== "medium" ? ` (${t.priority})` : ""}`,
    );
    parts.push("### Tasks\n" + taskLines.join("\n"));
  }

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

export async function compileContext(options: {
  db: DB;
  workspaceId: string;
  projectId?: string | null;
  threadId: string;
  personaId?: string | null;
  maxTokenBudget?: number;
}): Promise<CompiledContext> {
  const {
    db,
    workspaceId,
    projectId,
    threadId,
    personaId,
    maxTokenBudget = DEFAULT_MAX_TOKENS,
  } = options;

  const baseTokens = estimateTokens(BASE_IDENTITY);
  let remainingBudget = maxTokenBudget - baseTokens;

  // 0. Resolve persona (explicit ID or workspace default)
  let personaSection = "";
  const resolvedPersona = personaId
    ? await getPersonaById({ db, personaId })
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

  const skillsBudget = Math.min(
    skillsTokens,
    Math.floor(remainingBudget * 0.5),
  );
  const truncatedSkills = truncateToTokenBudget(skillsSection, skillsBudget);
  remainingBudget -= estimateTokens(truncatedSkills);

  // 2. Build knowledge section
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

  // Assemble final prompt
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

// ─── Job Handler ────────────────────────────────────────────────────────

/**
 * Handle a compile_context job from pg NOTIFY.
 *
 * Compiles the context, stores the result as a JSONB field on the
 * requesting entity, and notifies the execution engine.
 */
export function createCompileContextHandler(db: DB, jobRunner: JobRunner) {
  return async (payload: JobPayload): Promise<void> => {
    const p = payload as unknown as CompileContextPayload;

    const compiled = await compileContext({
      db,
      workspaceId: p.workspaceId,
      projectId: p.projectId,
      threadId: p.threadId,
      personaId: p.personaId,
    });

    // Store compiled context in DB (thread table for now)
    await db.execute(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (await import("drizzle-orm")).sql`
        UPDATE thread
        SET compiled_context = ${JSON.stringify(compiled)}::jsonb,
            context_compiled_at = NOW()
        WHERE id = ${p.threadId}
      `,
    );

    // Notify the execution engine that context is ready
    const replyChannel = p.replyChannel ?? "execution_engine:context_ready";
    await jobRunner.notify(replyChannel, {
      requestId: p.requestId,
      threadId: p.threadId,
      workspaceId: p.workspaceId,
      contextHash: compiled.tokenEstimate.toString(),
      timestamp: new Date().toISOString(),
    });
  };
}
