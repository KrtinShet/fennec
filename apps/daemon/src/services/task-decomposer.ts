/**
 * Task Decomposer — spawns a full agent to explore a project's codebase
 * and decompose a user's intent into parallelizable, independently-executable
 * tasks with non-overlapping file scopes.
 *
 * Agent-agnostic: uses resolvePlugins() to select agent/runtime/workspace.
 * On approval, materializes tasks + deps + group + decision in the DB.
 */

import { EventEmitter } from "node:events";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import pino from "pino";
import { z } from "zod";
import type {
  PluginLoader,
  AgentPlugin,
  AgentSession,
  AgentHandle,
  RuntimePlugin,
  RuntimeHandle,
} from "@fennec/core";
import { resolvePlugins } from "../plugin-resolver.js";
import type { DecisionRecord } from "../routes/decisions.js";
import type { Logger } from "../logger.js";

// ── Types ──────────────────────────────────────────────

export type DecompositionStrategy = "parallel" | "sequential" | "auto";

export interface PlannedTask {
  id: string;
  title: string;
  description: string;
  priority: "low" | "medium" | "high";
  acceptanceCriteria: string;
  fileScope: string[];
  dependsOn: string[];
  parallelGroup: number;
}

export interface DecompositionPlan {
  projectId: string;
  intent: string;
  strategy: DecompositionStrategy;
  tasks: PlannedTask[];
  rationale: string;
  estimatedComplexity: string;
  warnings: string[];
  proposalId?: string;
}

export interface MaterializationResult {
  groupId: string;
  tasks: Array<{ id: string; title: string; localId: string }>;
  dependenciesCreated: number;
  decisionId: string;
}

// ── Zod schema for agent output validation ─────────────

const plannedTaskSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  acceptanceCriteria: z.string().default(""),
  fileScope: z.array(z.string()).min(1),
  dependsOn: z.array(z.string()).default([]),
  parallelGroup: z.number().int().min(1).default(1),
});

const decompositionOutputSchema = z.object({
  tasks: z.array(plannedTaskSchema).min(1),
  rationale: z.string().default(""),
  estimatedComplexity: z.string().default("moderate"),
  warnings: z.array(z.string()).default([]),
});

// ── Validation helpers (exported for testing) ──────────

/**
 * Detect overlapping file scopes between tasks.
 * Returns pairs of task IDs that have overlapping scopes.
 */
export function detectOverlaps(
  tasks: PlannedTask[],
): Array<{ taskA: string; taskB: string; overlap: string }> {
  const overlaps: Array<{ taskA: string; taskB: string; overlap: string }> = [];

  for (let i = 0; i < tasks.length; i++) {
    for (let j = i + 1; j < tasks.length; j++) {
      const a = tasks[i]!;
      const b = tasks[j]!;

      for (const scopeA of a.fileScope) {
        for (const scopeB of b.fileScope) {
          const normA = normalizePath(scopeA);
          const normB = normalizePath(scopeB);

          if (normA === normB || normA.startsWith(normB) || normB.startsWith(normA)) {
            overlaps.push({ taskA: a.id, taskB: b.id, overlap: `${scopeA} <-> ${scopeB}` });
          }
        }
      }
    }
  }

  return overlaps;
}

function normalizePath(p: string): string {
  // Ensure trailing slash for boundary-aware directory comparisons
  // e.g. "src/routes" -> "src/routes/" so "src/routes-v2/" doesn't false-match
  const trimmed = p.replace(/\/+$/, "");
  return trimmed + "/";
}

/**
 * Detect cycles in the dependency graph using Kahn's algorithm.
 * Returns true if there are cycles.
 */
export function hasCycles(tasks: PlannedTask[]): boolean {
  const taskIds = new Set(tasks.map((t) => t.id));
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  for (const id of taskIds) {
    inDegree.set(id, 0);
    adjacency.set(id, []);
  }

  for (const task of tasks) {
    for (const dep of task.dependsOn) {
      if (!taskIds.has(dep)) continue; // dangling ref handled separately
      adjacency.get(dep)!.push(task.id);
      inDegree.set(task.id, (inDegree.get(task.id) ?? 0) + 1);
    }
  }

  const queue: string[] = [];
  for (const [id, degree] of inDegree) {
    if (degree === 0) queue.push(id);
  }

  let processed = 0;
  while (queue.length > 0) {
    const current = queue.shift()!;
    processed++;
    for (const neighbor of adjacency.get(current) ?? []) {
      const newDegree = (inDegree.get(neighbor) ?? 1) - 1;
      inDegree.set(neighbor, newDegree);
      if (newDegree === 0) queue.push(neighbor);
    }
  }

  return processed < taskIds.size;
}

/**
 * Find dependency references that don't point to any task in the plan.
 */
export function findDanglingDeps(tasks: PlannedTask[]): Array<{ taskId: string; missingDep: string }> {
  const taskIds = new Set(tasks.map((t) => t.id));
  const dangling: Array<{ taskId: string; missingDep: string }> = [];

  for (const task of tasks) {
    for (const dep of task.dependsOn) {
      if (!taskIds.has(dep)) {
        dangling.push({ taskId: task.id, missingDep: dep });
      }
    }
  }

  return dangling;
}

/**
 * Run all structural validations on a parsed decomposition.
 * Returns warnings (non-fatal) and errors (fatal).
 */
export function validateDecomposition(
  tasks: PlannedTask[],
): { warnings: string[]; errors: string[] } {
  const warnings: string[] = [];
  const errors: string[] = [];

  // Task count bounds
  if (tasks.length < 2) {
    warnings.push(`Only ${tasks.length} task(s) in decomposition — consider if decomposition is needed`);
  }
  if (tasks.length > 12) {
    warnings.push(`${tasks.length} tasks is unusually high — consider consolidating`);
  }

  // Overlap detection
  const overlaps = detectOverlaps(tasks);
  for (const o of overlaps) {
    warnings.push(`File scope overlap between ${o.taskA} and ${o.taskB}: ${o.overlap}`);
  }

  // Cycle detection
  if (hasCycles(tasks)) {
    errors.push("Dependency graph contains cycles — tasks cannot be ordered");
  }

  // Dangling dependency references
  const dangling = findDanglingDeps(tasks);
  for (const d of dangling) {
    errors.push(`Task ${d.taskId} depends on ${d.missingDep} which does not exist in the plan`);
  }

  return { warnings, errors };
}

// ── JSON extraction from agent output ──────────────────

/**
 * Extract JSON from agent output text.
 * Tries: raw parse → markdown ```json block → regex for object/array.
 */
export function extractJson(text: string): unknown {
  // Try raw first
  try {
    return JSON.parse(text.trim());
  } catch {
    // Try extracting from ```json ... ``` block
    const match = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
    if (match?.[1]) {
      try {
        return JSON.parse(match[1].trim());
      } catch {
        // Fall through
      }
    }
    // Try to find a JSON object or array anywhere in the text
    const objMatch = /(\{[\s\S]*\})/.exec(text);
    if (objMatch?.[1]) {
      try {
        return JSON.parse(objMatch[1]);
      } catch {
        // Fall through
      }
    }
    throw new Error(`Could not extract JSON from agent output (${text.length} chars)`);
  }
}

// ── Store interfaces ───────────────────────────────────

interface ProjectData {
  id: string;
  name: string;
  description: string | null;
  repoPath: string;
  config: Record<string, unknown> | null;
}

export interface DecomposerProjectStore {
  getProject(id: string): Promise<ProjectData | null>;
}

export interface DecomposerTaskStore {
  createTask(data: Record<string, unknown>): Promise<{ id: string; title: string }>;
  addDependency(taskId: string, dependsOnTaskId: string): Promise<void>;
}

export interface DecomposerTaskGroupStore {
  create(data: { projectId: string; title: string; description?: string; proposalId?: string }): Promise<{ id: string }>;
}

export interface DecomposerDecisionStore {
  createDecision(
    data: { projectId: string; title: string; rationale?: string; context?: string },
  ): Promise<DecisionRecord>;
}

export interface KnowledgeSearchFn {
  search(query: string, options?: { projectId?: string; limit?: number }): Promise<Array<{ entry: { type: string; content: string }; score: number }>>;
}

// ── Agent interaction types (duck-typed to avoid modifying core types) ──

type InteractivePlugin = AgentPlugin & {
  spawnInteractive?: (session: AgentSession) => Promise<AgentHandle>;
  attachToRuntime?: (sessionId: string, runtime: RuntimePlugin, handle: RuntimeHandle) => void;
  getLaunchCommand: (session: AgentSession) => { command: string; args: string[]; initialStdin?: string };
  getEnvironment: () => Record<string, string>;
  getMessages?: (sessionId: string) => Array<{ raw: unknown }>;
  onEvent?: (sessionId: string, callback: (msg: unknown) => void) => () => void;
};

// ── Deps ───────────────────────────────────────────────

export interface TaskDecomposerDeps {
  pluginLoader: PluginLoader;
  projectStore: DecomposerProjectStore;
  taskStore: DecomposerTaskStore;
  taskGroupStore: DecomposerTaskGroupStore;
  decisionStore: DecomposerDecisionStore;
  knowledgeSearch?: KnowledgeSearchFn;
  onDecisionCreated?: (decision: DecisionRecord) => void;
  log?: Logger;
}

// ── Public interface ───────────────────────────────────

export interface DecompositionSession {
  planId: string;
  projectId: string;
  intent: string;
  emitter: EventEmitter;
  /** Resolves when agent finishes. Plan is cached automatically. */
  done: Promise<DecompositionPlan>;
}

export interface TaskDecomposer {
  /** Start decomposition asynchronously. Returns immediately with an emitter for SSE streaming. */
  startDecompose(input: {
    projectId: string;
    intent: string;
    strategy?: DecompositionStrategy;
    proposalId?: string;
  }): Promise<DecompositionSession>;

  /** Get a running or completed decomposition session by planId. */
  getSession(planId: string): DecompositionSession | undefined;

  /** Get a cached plan by planId (available once agent finishes). */
  getPlan(planId: string): DecompositionPlan | undefined;

  approve(plan: DecompositionPlan): Promise<MaterializationResult>;
}

// ── Prompt builders ────────────────────────────────────

const DECOMPOSITION_SYSTEM_PROMPT = `You are a codebase architect. Your job is to explore this project and decompose a user's intent into parallelizable, independently-executable tasks.

CRITICAL RULES:
1. Each task MUST have non-overlapping file scope. Two tasks cannot modify the same file or directory. If task A touches "src/services/auth.ts", no other task can touch that file.
2. Dependencies should only exist when task B literally cannot start without task A's output existing on disk (e.g., B imports a type that A creates). Prefer independent tasks.
3. Each task must be self-contained — the agent executing it will NOT see other agents' work in progress.
4. Prefer 3-6 tasks. For monorepos, split along package boundaries.
5. Every task needs clear, specific acceptance criteria.
6. File scope entries can be directories (e.g., "src/services/") or specific files (e.g., "src/routes/auth.ts"). Use directories when a task owns an entire area.

EXPLORATION INSTRUCTIONS:
- Read key files: package.json, CLAUDE.md, tsconfig.json
- Understand the project's architecture, conventions, and existing patterns
- Identify which areas of the codebase the intent touches
- Check for existing implementations that can be reused or extended
- Look at the directory structure to understand module boundaries

OUTPUT FORMAT:
After exploring, your FINAL response must contain ONLY a JSON code block with this structure:

\`\`\`json
{
  "tasks": [
    {
      "id": "t1",
      "title": "Short imperative title",
      "description": "Detailed description of what to implement, including specific files to create/modify and implementation approach",
      "priority": "high",
      "acceptanceCriteria": "Specific, testable criteria for completion",
      "fileScope": ["src/services/", "src/routes/api.ts"],
      "dependsOn": [],
      "parallelGroup": 1
    }
  ],
  "rationale": "Why this decomposition makes sense and how the tasks relate",
  "estimatedComplexity": "simple|moderate|complex",
  "warnings": ["Any concerns about the decomposition"]
}
\`\`\`

IMPORTANT: The JSON code block must be your final output. Do not add text after it.`;

function buildTaskPrompt(
  intent: string,
  strategy: DecompositionStrategy,
  project: ProjectData,
  scanResult: Record<string, unknown> | undefined,
  claudeMd: string | null,
  knowledgeContext: string,
): string {
  const parts: string[] = [];

  parts.push(`INTENT: ${intent}`);
  parts.push(`STRATEGY: ${strategy} (parallel=maximize concurrency, sequential=dependency chain, auto=you decide based on the codebase)`);
  parts.push("");
  parts.push(`PROJECT: ${project.name}`);
  parts.push(`PATH: ${project.repoPath}`);

  if (scanResult) {
    const techStack: string[] = [];
    if (scanResult["packageManager"]) techStack.push(`Package manager: ${scanResult["packageManager"] as string}`);
    if (scanResult["frameworks"]) techStack.push(`Frameworks: ${(scanResult["frameworks"] as string[]).join(", ")}`);
    if (scanResult["testFramework"]) techStack.push(`Test framework: ${scanResult["testFramework"] as string}`);
    if (scanResult["typescript"]) techStack.push("TypeScript: yes");
    if (scanResult["monorepo"]) {
      const mono = scanResult["monorepo"] as Record<string, unknown>;
      if (mono["packages"]) techStack.push(`Monorepo packages: ${(mono["packages"] as string[]).join(", ")}`);
    }
    if (techStack.length > 0) {
      parts.push(`TECH STACK: ${techStack.join(" | ")}`);
    }
  }

  if (claudeMd) {
    const truncated = claudeMd.length > 8000 ? claudeMd.slice(0, 8000) + "\n...(truncated)" : claudeMd;
    parts.push("");
    parts.push("PROJECT INSTRUCTIONS (CLAUDE.md):");
    parts.push(truncated);
  }

  if (knowledgeContext) {
    parts.push("");
    parts.push("RELEVANT PAST CONTEXT:");
    parts.push(knowledgeContext);
  }

  parts.push("");
  parts.push("Now explore the codebase thoroughly, then produce the decomposition as specified.");

  return parts.join("\n");
}

// ── Implementation ─────────────────────────────────────

const POLL_INTERVAL_MS = 5000;
const AGENT_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes
const PLAN_TTL_MS = 10 * 60 * 1000; // 10 minutes

export function createTaskDecomposer(deps: TaskDecomposerDeps): TaskDecomposer {
  const {
    pluginLoader,
    projectStore,
    taskStore,
    taskGroupStore,
    decisionStore,
    knowledgeSearch,
    onDecisionCreated,
    log: injectedLog,
  } = deps;

  const log = injectedLog ?? pino({ name: "task-decomposer", level: "info" });

  // In-memory caches
  const sessions = new Map<string, DecompositionSession>();
  const planCache = new Map<string, { plan: DecompositionPlan; expiresAt: number }>();

  function cleanExpired(): void {
    const now = Date.now();
    for (const [key, entry] of planCache) {
      if (entry.expiresAt < now) planCache.delete(key);
    }
  }

  async function readClaudeMd(repoPath: string): Promise<string | null> {
    try {
      return await readFile(join(repoPath, "CLAUDE.md"), "utf-8");
    } catch {
      return null;
    }
  }

  async function queryKnowledge(intent: string, projectId: string): Promise<string> {
    if (!knowledgeSearch) return "";
    try {
      const results = await knowledgeSearch.search(intent, { projectId, limit: 5 });
      const items = results
        .filter((r) => r.score > 0.3)
        .map((r) => `- [${r.entry.type}] ${r.entry.content}`)
        .join("\n");
      return items || "";
    } catch {
      return "";
    }
  }

  /** Spawn agent via runtime plugin (follows TaskExecutor.spawnViaRuntime pattern) */
  async function spawnViaRuntime(
    session: AgentSession,
    runtimePlugin: RuntimePlugin,
    agent: InteractivePlugin,
  ): Promise<{ handle: AgentHandle; runtimeHandle: RuntimeHandle }> {
    const launchCmd = agent.getLaunchCommand(session);
    const env = agent.getEnvironment();

    const runtimeHandle = await runtimePlugin.create({
      sessionId: session.sessionId,
      workspacePath: session.workspacePath,
      launchCommand: launchCmd.command,
      args: launchCmd.args,
      environment: env,
    });

    // Wire agent's NDJSON parser to runtime's stdout stream
    agent.attachToRuntime?.(session.sessionId, runtimePlugin, runtimeHandle);

    // Send initial prompt via stdin if specified
    if (launchCmd.initialStdin) {
      await runtimePlugin.sendMessage(runtimeHandle, launchCmd.initialStdin);
    }

    const pid = runtimeHandle.data["pid"] as number | undefined;
    const handle: AgentHandle = { sessionId: session.sessionId, pid };

    return { handle, runtimeHandle };
  }

  /** Spawn agent via legacy path (direct spawn on agent plugin) */
  async function spawnLegacy(
    session: AgentSession,
    agent: InteractivePlugin,
  ): Promise<AgentHandle> {
    return agent.spawnInteractive
      ? agent.spawnInteractive(session)
      : agent.spawn(session);
  }

  /** Wait for agent to exit, with timeout */
  async function waitForAgent(
    handle: AgentHandle,
    agent: AgentPlugin,
    timeoutMs: number = AGENT_TIMEOUT_MS,
  ): Promise<void> {
    const deadline = Date.now() + timeoutMs;

    return new Promise((resolve, reject) => {
      const timer = setInterval(async () => {
        if (Date.now() > deadline) {
          clearInterval(timer);
          reject(new Error("Decomposition agent timed out"));
          return;
        }

        try {
          const activity = await agent.getActivity(handle);
          if (activity === "exited") {
            clearInterval(timer);
            resolve();
          } else if (activity === "stuck") {
            clearInterval(timer);
            reject(new Error("Decomposition agent appears stuck"));
          }
        } catch {
          clearInterval(timer);
          reject(new Error("Failed to poll decomposition agent"));
        }
      }, POLL_INTERVAL_MS);
    });
  }

  /** Collect agent output via getMessages (duck-typed, same pattern as TaskExecutor) */
  function collectAgentOutput(agent: InteractivePlugin, sessionId: string): string {
    if (!agent.getMessages) return "";

    const messages = agent.getMessages(sessionId);
    return messages
      .map((m) => {
        if (typeof m.raw === "string") return m.raw;
        try { return JSON.stringify(m.raw); } catch { return ""; }
      })
      .filter(Boolean)
      .join("\n");
  }

  /** Kill agent after completion or on error */
  async function killAgent(
    handle: AgentHandle,
    agent: AgentPlugin,
    runtimePlugin: RuntimePlugin | undefined,
  ): Promise<void> {
    try {
      if (runtimePlugin) {
        const rh: RuntimeHandle = {
          id: handle.sessionId,
          runtimeName: runtimePlugin.name ?? "process",
          data: { pid: handle.pid },
        };
        await runtimePlugin.destroy(rh);
      } else {
        await agent.kill(handle);
      }
    } catch {
      // Best effort cleanup
    }
  }

  /** Subscribe to agent's real-time output events and bridge to emitter */
  function subscribeAgentEvents(
    agent: InteractivePlugin,
    sessionId: string,
    emitter: EventEmitter,
  ): (() => void) | undefined {
    if (!agent.onEvent) return undefined;

    return agent.onEvent(sessionId, (msg: unknown) => {
      emitter.emit("output", msg);
    });
  }

  /** Parse and validate agent output, returning a DecompositionPlan or throwing */
  function parseAgentOutput(
    rawOutput: string,
    projectId: string,
    intent: string,
    strategy: DecompositionStrategy,
  ): DecompositionPlan {
    if (!rawOutput) {
      throw new Error("Decomposition agent produced no output");
    }

    const parsed = extractJson(rawOutput);
    const validated = decompositionOutputSchema.safeParse(parsed);
    if (!validated.success) {
      throw new Error(
        `Agent output failed validation: ${validated.error.issues.map((i) => i.message).join("; ")}`,
      );
    }

    const { warnings: validationWarnings, errors: validationErrors } = validateDecomposition(validated.data.tasks);

    if (validationErrors.length > 0) {
      throw new Error(`Decomposition has structural errors:\n${validationErrors.join("\n")}`);
    }

    const allWarnings = [...(validated.data.warnings ?? []), ...validationWarnings];

    return {
      projectId,
      intent,
      strategy,
      tasks: validated.data.tasks,
      rationale: validated.data.rationale,
      estimatedComplexity: validated.data.estimatedComplexity,
      warnings: allWarnings,
    };
  }

  // ── startDecompose (non-blocking) ──

  async function startDecompose(input: {
    projectId: string;
    intent: string;
    strategy?: DecompositionStrategy;
    proposalId?: string;
  }): Promise<DecompositionSession> {
    const { projectId, intent, strategy = "auto", proposalId } = input;

    // 1. Fetch project
    const project = await projectStore.getProject(projectId);
    if (!project) {
      throw new Error(`Project ${projectId} not found`);
    }

    // 2. Resolve plugins
    const resolved = resolvePlugins(pluginLoader, {});
    const agent = resolved.agent as InteractivePlugin;
    const runtimePlugin = resolved.runtime;

    // 3. Gather context
    const config = project.config ?? {};
    const scanResult = config["scanResult"] as Record<string, unknown> | undefined;
    const claudeMd = await readClaudeMd(project.repoPath);
    const knowledgeContext = await queryKnowledge(intent, projectId);

    // 4. Build prompts
    const taskPrompt = buildTaskPrompt(intent, strategy, project, scanResult, claudeMd, knowledgeContext);
    const fullPrompt = DECOMPOSITION_SYSTEM_PROMPT + "\n\n---\n\n" + taskPrompt;

    // 5. Create agent session
    const sessionId = `decompose-${projectId}-${Date.now()}`;
    const agentSession: AgentSession = {
      sessionId,
      taskId: `decompose-${projectId}`,
      workspacePath: project.repoPath,
      context: fullPrompt,
    };

    // 6. Spawn agent
    let handle: AgentHandle;
    if (runtimePlugin && agent.attachToRuntime) {
      const result = await spawnViaRuntime(agentSession, runtimePlugin, agent);
      handle = result.handle;
    } else {
      handle = await spawnLegacy(agentSession, agent);
    }

    // 7. Set up emitter and subscribe to agent events
    const planId = sessionId;
    const emitter = new EventEmitter();
    // Safety net: prevent ERR_UNHANDLED_ERROR if "error" is ever emitted with no listeners
    emitter.on("error", () => { /* intentional no-op */ });
    const unsubscribe = subscribeAgentEvents(agent, sessionId, emitter);

    log.info({ planId, projectId, intent, strategy }, "Decomposition started");

    // 8. Build the async pipeline: wait → collect → parse → cache → emit done/fail
    const done = (async (): Promise<DecompositionPlan> => {
      try {
        emitter.emit("stage", { stage: "exploring", message: "Agent is exploring the codebase..." });

        await waitForAgent(handle, agent);

        emitter.emit("stage", { stage: "parsing", message: "Parsing agent output..." });

        const rawOutput = collectAgentOutput(agent, sessionId);
        const plan = parseAgentOutput(rawOutput, projectId, intent, strategy);
        if (proposalId) plan.proposalId = proposalId;

        log.info({ planId, taskCount: plan.tasks.length, warnings: plan.warnings }, "Decomposition plan parsed");

        // Cache plan with TTL
        cleanExpired();
        planCache.set(planId, { plan, expiresAt: Date.now() + PLAN_TTL_MS });

        emitter.emit("done", { planId, plan });
        return plan;
      } catch (err) {
        log.error({ err, planId }, "Decomposition failed");
        await killAgent(handle, agent, runtimePlugin);
        const errorMsg = err instanceof Error ? err.message : "Decomposition failed";
        emitter.emit("fail", { error: errorMsg });
        throw err;
      } finally {
        unsubscribe?.();
        emitter.removeAllListeners();
        sessions.delete(planId);
      }
    })();

    const session: DecompositionSession = { planId, projectId, intent, emitter, done };
    sessions.set(planId, session);

    return session;
  }

  // ── approve ──

  async function approve(plan: DecompositionPlan): Promise<MaterializationResult> {
    log.info({ projectId: plan.projectId, intent: plan.intent, taskCount: plan.tasks.length }, "Approving decomposition plan");

    // 1. Create task group
    const group = await taskGroupStore.create({
      projectId: plan.projectId,
      title: plan.intent,
      description: plan.rationale,
      proposalId: plan.proposalId,
    });

    // 2. Phase 1: Create all tasks
    const idMap = new Map<string, string>();
    const createdTasks: Array<{ id: string; title: string; localId: string }> = [];

    for (const task of plan.tasks) {
      const fileScopeSection = task.fileScope.length > 0
        ? `\n\n## File Scope\n\nThis task is scoped to the following paths:\n${task.fileScope.map((s) => `- \`${s}\``).join("\n")}\n\nDo NOT modify files outside this scope.`
        : "";

      const description = (task.description ?? "") + fileScopeSection;

      const acSuffix = "\n\nAll changes must be within the declared file scope.";
      const acceptanceCriteria = (task.acceptanceCriteria ?? "") + acSuffix;

      const created = await taskStore.createTask({
        projectId: plan.projectId,
        title: task.title,
        description,
        priority: task.priority,
        status: "open",
        workflowType: "light",
        acceptanceCriteria,
        groupId: group.id,
      });

      idMap.set(task.id, created.id);
      createdTasks.push({ id: created.id, title: created.title, localId: task.id });
    }

    // 3. Phase 2: Wire dependencies
    let dependenciesCreated = 0;
    for (const task of plan.tasks) {
      const taskDbId = idMap.get(task.id);
      if (!taskDbId || task.dependsOn.length === 0) continue;

      for (const depLocalId of task.dependsOn) {
        const depDbId = idMap.get(depLocalId);
        if (!depDbId) continue; // dangling — skip (should have been caught in validation)

        await taskStore.addDependency(taskDbId, depDbId);
        dependenciesCreated++;
      }
    }

    // 4. Log decision
    const taskSummary = plan.tasks.map((t) => ({
      id: t.id,
      title: t.title,
      fileScope: t.fileScope,
      dependsOn: t.dependsOn,
      parallelGroup: t.parallelGroup,
    }));

    const decision = await decisionStore.createDecision({
      projectId: plan.projectId,
      title: `Decomposition: ${plan.intent}`,
      rationale: plan.rationale,
      context: JSON.stringify({
        strategy: plan.strategy,
        taskCount: plan.tasks.length,
        groupId: group.id,
        tasks: taskSummary,
        warnings: plan.warnings,
      }),
    });

    if (onDecisionCreated) {
      onDecisionCreated(decision);
    }

    log.info({ groupId: group.id, taskCount: createdTasks.length, dependenciesCreated }, "Decomposition materialized");

    return {
      groupId: group.id,
      tasks: createdTasks,
      dependenciesCreated,
      decisionId: decision.id,
    };
  }

  return {
    startDecompose,

    getSession(planId: string): DecompositionSession | undefined {
      return sessions.get(planId);
    },

    getPlan(planId: string): DecompositionPlan | undefined {
      cleanExpired();
      return planCache.get(planId)?.plan;
    },

    approve,
  };
}
