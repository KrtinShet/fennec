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
import type { ElaborationRound } from "../routes/ideas.js";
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

export interface DecomposerProposalStore {
  get(id: string): Promise<{ id: string; title: string; description: string | null; ideaId: string | null } | null>;
}

export interface DecomposerElaborationStore {
  getRoundsForIdea(ideaId: string): Promise<ElaborationRound[]>;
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
  proposalStore?: DecomposerProposalStore;
  elaborationStore?: DecomposerElaborationStore;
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

interface ProposalContext {
  title: string;
  description: string | null;
}

interface ElaborationContext {
  rounds: ElaborationRound[];
}

function buildTaskPrompt(
  intent: string,
  strategy: DecompositionStrategy,
  project: ProjectData,
  scanResult: Record<string, unknown> | undefined,
  claudeMd: string | null,
  knowledgeContext: string,
  proposal?: ProposalContext,
  elaboration?: ElaborationContext,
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

  // Full proposal context (fetched from DB, not truncated URL)
  if (proposal) {
    parts.push("");
    parts.push("PROPOSAL:");
    parts.push(`Title: ${proposal.title}`);
    if (proposal.description) {
      parts.push(`Description: ${proposal.description}`);
    }
  }

  // Elaboration Q&A — all rounds with questions and answers
  if (elaboration && elaboration.rounds.length > 0) {
    parts.push("");
    parts.push("ELABORATION Q&A (user's design decisions and clarifications):");
    for (const round of elaboration.rounds) {
      for (const q of round.questions) {
        if (!q.answer) continue;
        const answerText = q.answer.customText
          ?? q.answer.selectedOption
          ?? "(no answer)";
        parts.push(`- Q: ${q.text}`);
        parts.push(`  A: ${answerText}`);
      }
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
    proposalStore,
    elaborationStore,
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
      const content = await readFile(join(repoPath, "CLAUDE.md"), "utf-8");
      log.debug({ repoPath, length: content.length }, "Read CLAUDE.md");
      return content;
    } catch {
      log.debug({ repoPath }, "No CLAUDE.md found");
      return null;
    }
  }

  async function queryKnowledge(intent: string, projectId: string): Promise<string> {
    if (!knowledgeSearch) {
      log.debug("Knowledge search not available — skipping context enrichment");
      return "";
    }
    try {
      const results = await knowledgeSearch.search(intent, { projectId, limit: 5 });
      const relevant = results.filter((r) => r.score > 0.3);
      log.debug({ totalResults: results.length, relevantResults: relevant.length }, "Knowledge search completed");
      const items = relevant
        .map((r) => `- [${r.entry.type}] ${r.entry.content}`)
        .join("\n");
      return items || "";
    } catch (err) {
      log.warn({ err }, "Knowledge search failed — continuing without context");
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

    log.debug({ sessionId: session.sessionId, command: launchCmd.command, args: launchCmd.args }, "Spawning agent via runtime plugin");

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
    log.info({ sessionId: session.sessionId, pid }, "Agent spawned via runtime");

    return { handle, runtimeHandle };
  }

  /** Spawn agent via legacy path (direct spawn on agent plugin) */
  async function spawnLegacy(
    session: AgentSession,
    agent: InteractivePlugin,
  ): Promise<AgentHandle> {
    log.debug({ sessionId: session.sessionId, method: agent.spawnInteractive ? "interactive" : "standard" }, "Spawning agent via legacy path");
    const handle = agent.spawnInteractive
      ? await agent.spawnInteractive(session)
      : await agent.spawn(session);
    log.info({ sessionId: session.sessionId, pid: handle.pid }, "Agent spawned via legacy path");
    return handle;
  }

  /** Check if a process is still alive via signal 0 (no actual signal sent) */
  function isProcessAlive(pid: number | undefined): boolean {
    if (!pid) return false;
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  }

  /** Wait for agent to exit, with timeout and process liveness check */
  async function waitForAgent(
    handle: AgentHandle,
    agent: AgentPlugin,
    planId: string,
    timeoutMs: number = AGENT_TIMEOUT_MS,
  ): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    let pollCount = 0;
    let stuckSince: number | null = null;

    log.debug({ planId, timeoutMs, pid: handle.pid }, "Waiting for agent to complete");

    return new Promise((resolve, reject) => {
      const timer = setInterval(async () => {
        pollCount++;

        if (Date.now() > deadline) {
          clearInterval(timer);
          log.error({ planId, pid: handle.pid, pollCount, timeoutMs }, "Agent timed out — exceeded deadline");
          reject(new Error("Decomposition agent timed out"));
          return;
        }

        try {
          const activity = await agent.getActivity(handle);
          if (activity === "exited") {
            clearInterval(timer);
            log.info({ planId, pid: handle.pid, pollCount, elapsed: Date.now() - (deadline - timeoutMs) }, "Agent exited normally");
            resolve();
          } else if (activity === "stuck") {
            // Process liveness check — don't kill if the process is still alive
            const alive = isProcessAlive(handle.pid);
            if (!alive) {
              clearInterval(timer);
              log.error({ planId, pid: handle.pid, pollCount }, "Agent process is dead but never reported exit — treating as crash");
              reject(new Error("Decomposition agent process died unexpectedly"));
              return;
            }
            // Process alive but quiet — log warning and keep polling
            if (!stuckSince) stuckSince = Date.now();
            const quietMs = Date.now() - stuckSince;
            log.warn({ planId, pid: handle.pid, pollCount, quietMs, processAlive: true }, "Agent quiet but process alive — still waiting");
          } else {
            // Reset stuck tracker on any non-stuck activity
            stuckSince = null;
          }
        } catch (err) {
          clearInterval(timer);
          log.error({ err, planId, pid: handle.pid, pollCount }, "Failed to poll agent activity");
          reject(new Error("Failed to poll decomposition agent"));
        }
      }, POLL_INTERVAL_MS);
    });
  }

  /** Collect agent output via getMessages (duck-typed, same pattern as TaskExecutor) */
  function collectAgentOutput(agent: InteractivePlugin, sessionId: string): string {
    if (!agent.getMessages) {
      log.warn({ sessionId }, "Agent plugin does not support getMessages — no output to collect");
      return "";
    }

    const messages = agent.getMessages(sessionId);
    const output = messages
      .map((m) => {
        if (typeof m.raw === "string") return m.raw;
        try { return JSON.stringify(m.raw); } catch { return ""; }
      })
      .filter(Boolean)
      .join("\n");

    log.debug({ sessionId, messageCount: messages.length, outputLength: output.length }, "Collected agent output");
    return output;
  }

  /** Kill agent after completion or on error */
  async function killAgent(
    handle: AgentHandle,
    agent: AgentPlugin,
    runtimePlugin: RuntimePlugin | undefined,
  ): Promise<void> {
    log.debug({ sessionId: handle.sessionId, pid: handle.pid, via: runtimePlugin ? "runtime" : "agent" }, "Killing agent");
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
      log.debug({ sessionId: handle.sessionId }, "Agent killed successfully");
    } catch (err) {
      log.warn({ err, sessionId: handle.sessionId }, "Failed to kill agent — best effort cleanup");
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
      log.error({ projectId }, "Decomposition agent produced no output");
      throw new Error("Decomposition agent produced no output");
    }

    log.debug({ projectId, outputLength: rawOutput.length }, "Parsing agent output");

    const parsed = extractJson(rawOutput);
    const validated = decompositionOutputSchema.safeParse(parsed);
    if (!validated.success) {
      const issues = validated.error.issues.map((i) => i.message).join("; ");
      log.error({ projectId, issues }, "Agent output failed Zod validation");
      throw new Error(`Agent output failed validation: ${issues}`);
    }

    const { warnings: validationWarnings, errors: validationErrors } = validateDecomposition(validated.data.tasks);

    if (validationErrors.length > 0) {
      log.error({ projectId, errors: validationErrors }, "Decomposition has structural errors");
      throw new Error(`Decomposition has structural errors:\n${validationErrors.join("\n")}`);
    }

    if (validationWarnings.length > 0) {
      log.warn({ projectId, warnings: validationWarnings }, "Decomposition has structural warnings");
    }

    const allWarnings = [...(validated.data.warnings ?? []), ...validationWarnings];

    log.info(
      {
        projectId,
        taskCount: validated.data.tasks.length,
        complexity: validated.data.estimatedComplexity,
        taskIds: validated.data.tasks.map((t) => t.id),
        fileScopes: validated.data.tasks.map((t) => ({ id: t.id, scope: t.fileScope })),
        dependencies: validated.data.tasks.filter((t) => t.dependsOn.length > 0).map((t) => ({ id: t.id, dependsOn: t.dependsOn })),
        parallelGroups: [...new Set(validated.data.tasks.map((t) => t.parallelGroup))].length,
        warningCount: allWarnings.length,
      },
      "Decomposition plan validated",
    );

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

    log.info({ projectId, intent, strategy, proposalId }, "Starting decomposition");

    // 1. Fetch project
    const project = await projectStore.getProject(projectId);
    if (!project) {
      log.error({ projectId }, "Project not found");
      throw new Error(`Project ${projectId} not found`);
    }
    log.debug({ projectId, projectName: project.name, repoPath: project.repoPath }, "Project loaded");

    // 2. Resolve plugins
    const resolved = resolvePlugins(pluginLoader, {});
    const agent = resolved.agent as InteractivePlugin;
    const runtimePlugin = resolved.runtime;
    log.info({ agentPlugin: resolved.agentName, hasRuntime: !!runtimePlugin }, "Plugins resolved for decomposition");

    // 3. Gather context
    const config = project.config ?? {};
    const scanResult = config["scanResult"] as Record<string, unknown> | undefined;
    log.debug({ hasScanResult: !!scanResult }, "Gathering project context");
    const claudeMd = await readClaudeMd(project.repoPath);
    const knowledgeContext = await queryKnowledge(intent, projectId);

    // 3b. Fetch proposal + elaboration context if proposalId provided
    let proposalContext: ProposalContext | undefined;
    let elaborationContext: ElaborationContext | undefined;

    if (proposalId && proposalStore) {
      const proposal = await proposalStore.get(proposalId);
      if (proposal) {
        proposalContext = { title: proposal.title, description: proposal.description };
        log.info({ proposalId, title: proposal.title, hasDescription: !!proposal.description, ideaId: proposal.ideaId }, "Fetched proposal context");

        if (proposal.ideaId && elaborationStore) {
          const rounds = await elaborationStore.getRoundsForIdea(proposal.ideaId);
          if (rounds.length > 0) {
            elaborationContext = { rounds };
            const answeredCount = rounds.reduce((sum, r) => sum + r.questions.filter((q) => q.answer).length, 0);
            log.info({ ideaId: proposal.ideaId, roundCount: rounds.length, answeredQuestions: answeredCount }, "Fetched elaboration context");
          }
        }
      } else {
        log.warn({ proposalId }, "Proposal not found — decomposing without proposal context");
      }
    }

    // 4. Build prompts
    const taskPrompt = buildTaskPrompt(intent, strategy, project, scanResult, claudeMd, knowledgeContext, proposalContext, elaborationContext);
    const fullPrompt = DECOMPOSITION_SYSTEM_PROMPT + "\n\n---\n\n" + taskPrompt;
    log.debug({ promptLength: fullPrompt.length, hasClaudeMd: !!claudeMd, hasKnowledge: !!knowledgeContext, hasProposal: !!proposalContext, hasElaboration: !!elaborationContext }, "Prompts built");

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
    const spawnMethod = runtimePlugin && agent.attachToRuntime ? "runtime" : "legacy";
    log.info({ sessionId, spawnMethod, workspacePath: project.repoPath }, "Spawning decomposition agent");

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

    log.info({ planId, projectId, intent, strategy, pid: handle.pid }, "Decomposition agent running");

    // 8. Build the async pipeline: wait → collect → parse → cache → emit done/fail
    const done = (async (): Promise<DecompositionPlan> => {
      try {
        log.debug({ planId }, "Pipeline stage: exploring — agent is exploring codebase");
        emitter.emit("stage", { stage: "exploring", message: "Agent is exploring the codebase..." });

        await waitForAgent(handle, agent, planId);

        log.debug({ planId }, "Pipeline stage: parsing — collecting and parsing agent output");
        emitter.emit("stage", { stage: "parsing", message: "Parsing agent output..." });

        const rawOutput = collectAgentOutput(agent, sessionId);
        const plan = parseAgentOutput(rawOutput, projectId, intent, strategy);
        if (proposalId) plan.proposalId = proposalId;

        // Cache plan with TTL
        cleanExpired();
        planCache.set(planId, { plan, expiresAt: Date.now() + PLAN_TTL_MS });
        log.info(
          {
            planId,
            projectId,
            taskCount: plan.tasks.length,
            complexity: plan.estimatedComplexity,
            tasks: plan.tasks.map((t) => ({ id: t.id, title: t.title, priority: t.priority, fileScope: t.fileScope })),
            warnings: plan.warnings,
            cacheTtlMs: PLAN_TTL_MS,
          },
          "Decomposition complete — plan cached and ready for approval",
        );

        emitter.emit("done", { planId, plan });
        return plan;
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : "Decomposition failed";
        log.error({ err, planId, projectId, intent }, "Decomposition pipeline failed");
        await killAgent(handle, agent, runtimePlugin);
        emitter.emit("fail", { error: errorMsg });
        throw err;
      } finally {
        unsubscribe?.();
        emitter.removeAllListeners();
        sessions.delete(planId);
        log.debug({ planId }, "Decomposition session cleaned up");
      }
    })();

    const session: DecompositionSession = { planId, projectId, intent, emitter, done };
    sessions.set(planId, session);

    return session;
  }

  // ── approve ──

  async function approve(plan: DecompositionPlan): Promise<MaterializationResult> {
    log.info({ projectId: plan.projectId, intent: plan.intent, taskCount: plan.tasks.length, strategy: plan.strategy }, "Approving decomposition plan — starting materialization");

    // 1. Create task group
    const group = await taskGroupStore.create({
      projectId: plan.projectId,
      title: plan.intent,
      description: plan.rationale,
      proposalId: plan.proposalId,
    });
    log.info({ groupId: group.id, projectId: plan.projectId, title: plan.intent }, "Task group created");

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
      log.debug({ localId: task.id, dbId: created.id, title: task.title, priority: task.priority, fileScope: task.fileScope, groupId: group.id }, "Task created");
    }
    log.info({ groupId: group.id, taskCount: createdTasks.length }, "All tasks created");

    // 3. Phase 2: Wire dependencies
    let dependenciesCreated = 0;
    for (const task of plan.tasks) {
      const taskDbId = idMap.get(task.id);
      if (!taskDbId || task.dependsOn.length === 0) continue;

      for (const depLocalId of task.dependsOn) {
        const depDbId = idMap.get(depLocalId);
        if (!depDbId) {
          log.warn({ taskId: task.id, missingDep: depLocalId }, "Dangling dependency reference — skipping");
          continue;
        }

        await taskStore.addDependency(taskDbId, depDbId);
        dependenciesCreated++;
        log.debug({ taskId: taskDbId, dependsOn: depDbId, localTaskId: task.id, localDepId: depLocalId }, "Dependency wired");
      }
    }
    if (dependenciesCreated > 0) {
      log.info({ groupId: group.id, dependenciesCreated }, "Dependencies wired");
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
    log.debug({ decisionId: decision.id }, "Decision logged");

    if (onDecisionCreated) {
      onDecisionCreated(decision);
    }

    log.info(
      {
        groupId: group.id,
        taskCount: createdTasks.length,
        dependenciesCreated,
        decisionId: decision.id,
        tasks: createdTasks.map((t) => ({ id: t.id, localId: t.localId, title: t.title })),
      },
      "Decomposition materialized — tasks ready for execution",
    );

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
