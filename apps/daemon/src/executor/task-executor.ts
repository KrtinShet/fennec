/**
 * TaskExecutor — orchestrates the full task lifecycle:
 * worktree → context → agent → monitor → commit → PR → cost tracking
 *
 * Supports up to 6 concurrent executions.
 */

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { EventEmitter } from "node:events";
import pino from "pino";
import type {
  EventBus,
  AgentPlugin,
  AgentSession,
  WorkspacePlugin,
  ScmPlugin,
  RuntimePlugin,
  RuntimeHandle,
  WorkspaceHandle,
  AgentHandle,
  RepoRef,
  PluginLoader,
} from "@fennec/core";
import type { ContextBuilder, TaskInput } from "./context-builder.js";
import { parseAgentOutput, type ParsedOutput } from "./output-parser.js";
import { resolvePlugins, type PluginSelection } from "../plugin-resolver.js";
import type { Logger } from "../logger.js";

/** Project shape as returned by the store (config may be null) */
interface ProjectData {
  id: string;
  name: string;
  description: string | null;
  repoPath: string;
  config: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

const execFileAsync = promisify(execFile);

/** Detect the default branch of a git repo (main, master, etc.) */
export async function detectDefaultBranch(repoPath: string): Promise<string> {
  try {
    // Try symbolic-ref of origin/HEAD first
    const { stdout } = await execFileAsync("git", [
      "symbolic-ref", "refs/remotes/origin/HEAD", "--short",
    ], { cwd: repoPath });
    // Returns "origin/master" or "origin/main" — strip the "origin/" prefix
    const ref = stdout.trim();
    return ref.replace(/^origin\//, "");
  } catch {
    // Fallback: check if HEAD is on a branch
    try {
      const { stdout } = await execFileAsync("git", [
        "rev-parse", "--abbrev-ref", "HEAD",
      ], { cwd: repoPath });
      return stdout.trim();
    } catch {
      return "HEAD";
    }
  }
}

// --- Public types ---

export interface ExecutionResult {
  taskId: string;
  status: "completed" | "failed";
  prUrl?: string;
  filesChanged: string[];
  cost: { inputTokens: number; outputTokens: number; totalUsd: number };
  duration: number;
  error?: string;
}

export type ExecutionStage =
  | "queued"
  | "creating_workspace"
  | "building_context"
  | "spawning_agent"
  | "running"
  | "verifying"
  | "committing"
  | "creating_pr"
  | "completed"
  | "failed";

export interface ExecutionStatus {
  taskId: string;
  stage: ExecutionStage;
  startedAt: number;
  attempt: number;
  handle?: AgentHandle;
  workspace?: WorkspaceHandle;
  /** @internal Resolved agent plugin for this execution (for sendToAgent) */
  resolvedAgent?: AgentPlugin;
  /** @internal Name of the resolved agent plugin */
  resolvedAgentName?: string;
  /** @internal */
  abort?: AbortController;
  /** @internal EventEmitter for SSE streaming — emits "output", "stage", "done", "fail" */
  emitter?: EventEmitter;
}

// --- Store interfaces (minimal surface needed by executor) ---

export interface ExecutorProjectStore {
  getProject(id: string): Promise<ProjectData | null>;
}

export interface ExecutorTaskStore {
  getTask(id: string): Promise<unknown | null>;
  updateTask(id: string, data: Record<string, unknown>): Promise<unknown | null>;
}

export interface ExecutorCostStore {
  createCostEvent(data: {
    sessionId: string;
    inputTokens: number;
    outputTokens: number;
    cost: string;
    model: string;
  }): Promise<unknown>;
}

export interface ExecutorAgentSessionStore {
  createSession(data: { id: string; taskId: string; agentPlugin: string; pid?: number }): Promise<unknown>;
  updateSession(id: string, data: { status?: string; endedAt?: Date }): Promise<unknown>;
  appendMessage(data: { sessionId: string; role: string; content: string }): Promise<unknown>;
}

// --- Task group store (optional — for group execution) ---

export interface ExecutorTaskGroupStore {
  get(id: string): Promise<{
    id: string;
    projectId: string;
    title: string;
    description: string | null;
    status: string;
    branchName: string | null;
    prUrl: string | null;
  } | null>;
  getGroupTasks(groupId: string): Promise<Array<{
    id: string;
    projectId: string;
    title: string;
    description: string | null;
    status: string;
    priority: string;
  }>>;
  update(id: string, data: Record<string, unknown>): Promise<unknown>;
}

// --- Agent registry (optional — for /api/agents visibility) ---

export interface AgentRegistry {
  register(handle: AgentHandle): void;
  unregister(sessionId: string): void;
}

// --- Deps ---

export interface TaskExecutorDeps {
  eventBus: EventBus;
  agentPlugin: AgentPlugin;
  runtimePlugin?: RuntimePlugin;
  workspacePlugin: WorkspacePlugin;
  scmPlugin?: ScmPlugin;
  projectStore: ExecutorProjectStore;
  taskStore: ExecutorTaskStore;
  costStore?: ExecutorCostStore;
  agentSessionStore?: ExecutorAgentSessionStore;
  taskGroupStore?: ExecutorTaskGroupStore;
  contextBuilder: ContextBuilder;
  agentRegistry?: AgentRegistry;
  /** When provided, enables per-task plugin selection via the fallback chain */
  pluginLoader?: PluginLoader;
  maxConcurrency?: number;
  pollIntervalMs?: number;
  log?: Logger;
}

// --- Implementation ---

const MAX_CONCURRENCY = 6;
const POLL_INTERVAL_MS = 5000;
const MAX_ATTEMPTS = 2;

/** Thrown when the agent is detected as stuck (no output for extended period). */
export class AgentStuckError extends Error {
  constructor(taskId: string) {
    super(`Agent stuck for task ${taskId} (no output for extended period)`);
    this.name = "AgentStuckError";
  }
}

export interface TaskExecutor {
  execute(taskId: string): Promise<ExecutionResult>;
  /** Execute all tasks in a group sequentially, sharing one workspace and creating one PR. */
  executeGroup(groupId: string): Promise<ExecutionResult[]>;
  cancel(taskId: string): Promise<void>;
  getStatus(taskId: string): ExecutionStatus | undefined;
  activeCount(): number;
  /** Send a message to the running agent for a task. Requires interactive spawn. */
  sendToAgent(taskId: string, message: string): Promise<void>;
  /** Get the per-execution EventEmitter for SSE streaming. */
  getEmitter(taskId: string): EventEmitter | undefined;
}

export function createTaskExecutor(deps: TaskExecutorDeps): TaskExecutor {
  const {
    eventBus,
    agentPlugin,
    runtimePlugin,
    workspacePlugin,
    scmPlugin,
    projectStore,
    taskStore,
    costStore,
    agentSessionStore,
    taskGroupStore,
    contextBuilder,
    agentRegistry,
    pluginLoader,
    maxConcurrency = MAX_CONCURRENCY,
    pollIntervalMs = POLL_INTERVAL_MS,
    log: injectedLog,
  } = deps;

  const log = injectedLog ?? pino({ name: "task-executor", level: "info" });

  const executions = new Map<string, ExecutionStatus>();

  function setStage(taskId: string, stage: ExecutionStage): void {
    const status = executions.get(taskId);
    if (status) {
      status.stage = stage;
      status.emitter?.emit("stage", stage);
    }
    void eventBus.emit("task.executing", { taskId, stage, attempt: status?.attempt });
  }

  async function gitInWorktree(
    cwd: string,
    args: string[],
  ): Promise<{ stdout: string; stderr: string }> {
    return execFileAsync("git", args, { cwd });
  }

  async function collectAgentOutput(
    handle: AgentHandle,
    resolvedAgent: AgentPlugin = agentPlugin,
  ): Promise<string> {
    const pluginWithMessages = resolvedAgent as AgentPlugin & {
      getMessages?: (sessionId: string) => Array<{ type: string; content: string; raw: unknown }>;
    };
    if (pluginWithMessages.getMessages) {
      const messages = pluginWithMessages.getMessages(handle.sessionId);
      // Extract only assistant text — skip tool_use, tool_result, system, result, text_delta
      return messages
        .filter((m) => m.type === "assistant" && m.content)
        .map((m) => m.content)
        .join("\n");
    }
    return "";
  }

  function buildRepoRef(project: ProjectData, worktreePath: string): RepoRef {
    // Extract owner/repo from git remote or project config
    const config = project.config ?? {};
    return {
      owner: (config["githubOwner"] as string) ?? "",
      repo: (config["githubRepo"] as string) ?? project.name,
      path: worktreePath,
    };
  }

  /** Kill an agent — via runtime if available, otherwise via agent plugin */
  async function killAgent(
    handle: AgentHandle,
    resolvedAgent: AgentPlugin = agentPlugin,
    resolvedRuntime: RuntimePlugin | undefined = runtimePlugin,
  ): Promise<void> {
    log.debug({ sessionId: handle.sessionId, pid: handle.pid, via: resolvedRuntime ? "runtime" : "agent" }, "Killing agent");
    if (resolvedRuntime) {
      // Reconstruct a RuntimeHandle from the AgentHandle's data
      const rh: RuntimeHandle = {
        id: handle.sessionId,
        runtimeName: resolvedRuntime.name ?? "process",
        data: { pid: handle.pid },
      };
      await resolvedRuntime.destroy(rh);
    } else {
      await resolvedAgent.kill(handle);
    }
    log.debug({ sessionId: handle.sessionId }, "Agent killed");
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

  async function waitForAgent(
    handle: AgentHandle,
    taskId: string,
    signal: AbortSignal,
    resolvedAgent: AgentPlugin = agentPlugin,
  ): Promise<void> {
    let pollCount = 0;
    let stuckSince: number | null = null;
    const waitStartTime = Date.now();
    log.debug({ taskId, pid: handle.pid, pollIntervalMs }, "Waiting for agent to complete");

    return new Promise((resolve, reject) => {
      if (signal.aborted) {
        log.info({ taskId }, "Execution already cancelled before agent wait");
        reject(new Error("Execution cancelled"));
        return;
      }

      const timer = setInterval(async () => {
        pollCount++;

        if (signal.aborted) {
          clearInterval(timer);
          log.info({ taskId, pollCount }, "Execution cancelled during agent wait");
          reject(new Error("Execution cancelled"));
          return;
        }

        try {
          const activity = await resolvedAgent.getActivity(handle);
          if (activity === "exited") {
            clearInterval(timer);
            log.debug({ taskId, pid: handle.pid, pollCount, waitDuration: Date.now() - waitStartTime }, "Agent poll: exited");
            resolve();
          } else if (activity === "stuck") {
            // Process liveness check — don't kill if the process is still alive
            const alive = isProcessAlive(handle.pid);
            if (!alive) {
              clearInterval(timer);
              log.error({ taskId, pid: handle.pid, pollCount }, "Agent process is dead but never reported exit — treating as crash");
              void eventBus.emit("agent.stuck", {
                handle,
                taskId,
                reason: "Agent process died unexpectedly",
              });
              reject(new AgentStuckError(taskId));
              return;
            }
            // Process alive but quiet — log warning and keep polling
            if (!stuckSince) stuckSince = Date.now();
            const quietMs = Date.now() - stuckSince;
            log.warn({ taskId, pid: handle.pid, pollCount, quietMs, processAlive: true }, "Agent quiet but process alive — still waiting");
          } else {
            // Reset stuck tracker on any non-stuck activity
            stuckSince = null;
          }
        } catch (err) {
          clearInterval(timer);
          log.error({ err, taskId, pid: handle.pid, pollCount }, "Failed to poll agent activity");
          reject(new Error("Failed to poll agent activity"));
        }
      }, pollIntervalMs);

      signal.addEventListener("abort", () => {
        clearInterval(timer);
        log.info({ taskId, pollCount }, "Abort signal received during agent wait");
        reject(new Error("Execution cancelled"));
      }, { once: true });
    });
  }

  async function commitChanges(
    worktreePath: string,
    task: TaskInput,
  ): Promise<{ hasChanges: boolean; commitSha: string | null }> {
    // Check for changes
    const { stdout: statusOut } = await gitInWorktree(worktreePath, [
      "status",
      "--porcelain",
    ]);

    if (!statusOut.trim()) {
      log.info({ taskId: task.id }, "No changes to commit");
      return { hasChanges: false, commitSha: null };
    }

    const changedFiles = statusOut.trim().split("\n").length;
    log.debug({ taskId: task.id, changedFiles }, "Staging and committing changes");

    // Stage all changes
    await gitInWorktree(worktreePath, ["add", "-A"]);

    // Commit
    const commitMsg = `feat: ${task.title}\n\nAutomated by Fennec task executor (task ${task.id})`;
    await gitInWorktree(worktreePath, ["commit", "-m", commitMsg]);

    // Get commit SHA
    const { stdout: sha } = await gitInWorktree(worktreePath, [
      "rev-parse",
      "HEAD",
    ]);

    log.info({ taskId: task.id, commitSha: sha.trim(), changedFiles }, "Changes committed");
    return { hasChanges: true, commitSha: sha.trim() };
  }

  async function pushAndCreatePR(
    project: ProjectData,
    workspace: WorkspaceHandle,
    task: TaskInput,
  ): Promise<string | undefined> {
    if (!scmPlugin) {
      log.info({ taskId: task.id }, "PR creation skipped — no SCM plugin loaded");
      void eventBus.emit("task.executing", {
        taskId: task.id,
        stage: "pr_skipped: no SCM plugin loaded",
      });
      return undefined;
    }

    const repoRef = buildRepoRef(project, workspace.path);
    log.debug({ taskId: task.id, branch: workspace.branch, owner: repoRef.owner, repo: repoRef.repo }, "Pushing branch to remote");

    // Push branch to remote
    try {
      await gitInWorktree(workspace.path, [
        "push",
        "-u",
        "origin",
        workspace.branch,
      ]);
      log.info({ taskId: task.id, branch: workspace.branch }, "Branch pushed to remote");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      log.error({ taskId: task.id, branch: workspace.branch, error: msg.slice(0, 500) }, "Failed to push branch");
      void eventBus.emit("task.executing", {
        taskId: task.id,
        stage: `push_failed: ${msg.slice(0, 200)}`,
      });
      return undefined;
    }

    // Detect default branch for PR base
    const baseBranch = await detectDefaultBranch(workspace.path);
    log.debug({ taskId: task.id, baseBranch, headBranch: workspace.branch }, "Creating pull request");

    // Create PR
    try {
      const prHandle = await scmPlugin.createPR(repoRef, {
        title: task.title,
        body: `Automated PR for task: ${task.title}\n\nTask ID: ${task.id}\n\n${task.description ?? ""}`,
        head: workspace.branch,
        base: baseBranch,
      });

      log.info({ taskId: task.id, prUrl: prHandle.url, head: workspace.branch, base: baseBranch }, "Pull request created");
      void eventBus.emit("pr.created", { pr: prHandle, taskId: task.id });
      return prHandle.url;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      log.error({ taskId: task.id, error: msg.slice(0, 500), head: workspace.branch, base: baseBranch }, "Failed to create pull request");
      void eventBus.emit("task.executing", {
        taskId: task.id,
        stage: `pr_creation_failed: ${msg.slice(0, 200)}`,
      });
      return undefined;
    }
  }

  async function writeCostEvent(
    sessionId: string,
    parsed: ParsedOutput,
  ): Promise<void> {
    if (!costStore || !parsed.cost) {
      log.debug({ sessionId, hasCostStore: !!costStore, hasCost: !!parsed.cost }, "Cost event skipped");
      return;
    }

    await costStore.createCostEvent({
      sessionId,
      inputTokens: parsed.cost.inputTokens,
      outputTokens: parsed.cost.outputTokens,
      cost: String(parsed.cost.costUsd),
      model: parsed.cost.model,
    });
    log.debug({ sessionId, inputTokens: parsed.cost.inputTokens, outputTokens: parsed.cost.outputTokens, costUsd: parsed.cost.costUsd, model: parsed.cost.model }, "Cost event recorded");
  }

  // Duck-typed extended plugin interface (avoids modifying core types.ts)
  type InteractivePlugin = AgentPlugin & {
    spawnInteractive?: (session: AgentSession) => Promise<AgentHandle>;
    onEvent?: (sessionId: string, callback: (msg: unknown) => void) => () => void;
    closeStdin?: (handle: AgentHandle) => void;
    attachToRuntime?: (sessionId: string, runtime: RuntimePlugin, handle: RuntimeHandle) => void;
    name?: string;
  };

  /** Subscribe to agent events and bridge them to EventBus/SSE/DB */
  function subscribeAgentEvents(
    ext: InteractivePlugin,
    sessionId: string,
    handle: AgentHandle,
    execStatus: ExecutionStatus,
  ): (() => void) | undefined {
    if (!ext.onEvent) return undefined;

    return ext.onEvent(sessionId, (msg: unknown) => {
      // Bridge to EventBus for WebSocket/dashboard consumers
      void eventBus.emit("agent.message", {
        handle,
        message: typeof msg === "string" ? msg : JSON.stringify(msg),
      });
      // Bridge to per-task emitter for SSE streaming
      execStatus.emitter?.emit("output", msg);

      // Persist message to DB (fire-and-forget)
      if (agentSessionStore && msg && typeof msg === "object") {
        const m = msg as Record<string, unknown>;
        const msgType = m["type"] as string | undefined;
        if (msgType === "text_delta" || msgType === "assistant") {
          const content = m["content"] as string | undefined;
          if (content) {
            void agentSessionStore.appendMessage({
              sessionId,
              role: "agent",
              content,
            }).catch(() => {});
          }
        } else if (msgType === "tool_use" || msgType === "tool_result") {
          void agentSessionStore.appendMessage({
            sessionId,
            role: "agent",
            content: JSON.stringify(m),
          }).catch(() => {});
        } else if (msgType === "system") {
          const content = m["content"] as string | undefined;
          if (content) {
            void agentSessionStore.appendMessage({
              sessionId,
              role: "system",
              content,
            }).catch(() => {});
          }
        }
        // Skip "result" (cost summary) and "unknown" types
      }
    });
  }

  /** Spawn agent via runtime plugin (new path) */
  async function spawnViaRuntime(
    session: AgentSession,
    runtimePluginRef: RuntimePlugin,
    ext: InteractivePlugin,
  ): Promise<{ handle: AgentHandle; runtimeHandle: RuntimeHandle }> {
    const launchCmd = ext.getLaunchCommand(session);
    const env = ext.getEnvironment();

    log.debug({ sessionId: session.sessionId, command: launchCmd.command, args: launchCmd.args, hasInitialStdin: !!launchCmd.initialStdin }, "Launching agent via runtime plugin");

    const runtimeHandle = await runtimePluginRef.create({
      sessionId: session.sessionId,
      workspacePath: session.workspacePath,
      launchCommand: launchCmd.command,
      args: launchCmd.args,
      environment: env,
    });

    // Wire agent's NDJSON parser to runtime's stdout stream
    ext.attachToRuntime?.(session.sessionId, runtimePluginRef, runtimeHandle);

    // Send initial prompt via stdin if specified
    if (launchCmd.initialStdin) {
      await runtimePluginRef.sendMessage(runtimeHandle, launchCmd.initialStdin);
    }

    const pid = runtimeHandle.data["pid"] as number | undefined;
    const handle: AgentHandle = { sessionId: session.sessionId, pid };
    log.debug({ sessionId: session.sessionId, pid }, "Runtime agent launched");

    return { handle, runtimeHandle };
  }

  /** Spawn agent via legacy path — always use single-turn spawn (closes stdin
   *  after prompt). Using spawnInteractive keeps stdin open which prevents the
   *  Claude CLI from exiting after producing output. */
  async function spawnLegacy(
    session: AgentSession,
    _ext: InteractivePlugin,
    resolvedAgent: AgentPlugin = agentPlugin,
  ): Promise<AgentHandle> {
    return resolvedAgent.spawn(session);
  }

  /** Run agent in worktree: spawn, monitor, collect output. Returns parsed output on success. */
  async function runAgent(
    taskId: string,
    worktreePath: string,
    contextPrompt: string,
    rules: string[] | undefined,
    execStatus: ExecutionStatus,
    signal: AbortSignal,
  ): Promise<ParsedOutput> {
    // Use per-execution resolved plugins if available, otherwise fall back to deps
    const resolvedAgent = execStatus.resolvedAgent ?? agentPlugin;
    const resolvedRuntime = runtimePlugin; // runtime resolved at execute() level

    setStage(taskId, "spawning_agent");
    const sessionId = execStatus.attempt === 1
      ? taskId
      : `${taskId}-retry-${execStatus.attempt}`;

    const session: AgentSession = {
      sessionId,
      taskId,
      workspacePath: worktreePath,
      context: contextPrompt,
      rules: rules?.join("\n"),
    };

    const ext = resolvedAgent as InteractivePlugin;
    let handle: AgentHandle;

    const spawnMethod = resolvedRuntime && ext.attachToRuntime ? "runtime" : "legacy";
    log.info({ taskId, sessionId, attempt: execStatus.attempt, spawnMethod, worktreePath, promptLength: contextPrompt.length, rulesCount: rules?.length ?? 0 }, "Spawning agent");

    // Use runtime plugin if available (new orchestration path)
    if (resolvedRuntime && ext.attachToRuntime) {
      const result = await spawnViaRuntime(session, resolvedRuntime, ext);
      handle = result.handle;
    } else {
      // Legacy path: agent plugin spawns directly
      handle = await spawnLegacy(session, ext, resolvedAgent);
    }

    log.info({ taskId, sessionId, pid: handle.pid, agentPlugin: execStatus.resolvedAgentName }, "Agent spawned — monitoring");

    // Enrich handle with taskId/startedAt so it appears in agent listings filtered by project.
    const enriched = handle as AgentHandle & { taskId?: string; startedAt?: number };
    enriched.taskId = taskId;
    enriched.startedAt = Date.now();
    execStatus.handle = enriched;
    agentRegistry?.register(enriched);

    // Persist session to DB (fire-and-forget to avoid blocking spawn)
    if (agentSessionStore) {
      void agentSessionStore.createSession({
        id: sessionId,
        taskId,
        agentPlugin: execStatus.resolvedAgentName ?? "unknown",
        pid: handle.pid,
      }).catch(() => {}); // best-effort
    }

    // Subscribe to real-time agent output for streaming
    const unsubscribe = subscribeAgentEvents(ext, sessionId, handle, execStatus);

    void eventBus.emit("agent.spawned", { session, handle });

    setStage(taskId, "running");
    const agentStartTime = Date.now();

    try {
      await waitForAgent(handle, taskId, signal, resolvedAgent);
      const agentDuration = Date.now() - agentStartTime;
      log.info({ taskId, sessionId, pid: handle.pid, agentDuration }, "Agent exited normally");
      // Agent exited normally — mark session completed
      if (agentSessionStore) {
        void agentSessionStore.updateSession(sessionId, {
          status: "completed",
          endedAt: new Date(),
        }).catch(() => {});
      }
    } finally {
      // Clean up event subscription
      unsubscribe?.();
    }

    log.debug({ taskId, sessionId }, "Collecting agent output");
    const rawOutput = await collectAgentOutput(handle, resolvedAgent);
    log.debug({ taskId, outputLength: rawOutput.length }, "Agent output collected — parsing");
    return parseAgentOutput(rawOutput);
  }

  function inferBuildCommand(
    scanResult: Record<string, unknown> | undefined,
  ): string | null {
    if (!scanResult) return null;
    const pm = scanResult["packageManager"] as string | undefined;
    const buildTools = scanResult["buildTools"] as string[] | undefined;
    if (!pm) return null;

    if (buildTools?.includes("turbo")) {
      return `${pm} exec turbo run build`;
    }
    if (buildTools?.includes("tsc")) {
      return `${pm} run build`;
    }
    return null;
  }

  function inferTestCommand(
    scanResult: Record<string, unknown> | undefined,
  ): string | null {
    if (!scanResult) return null;
    const pm = scanResult["packageManager"] as string | undefined;
    const testFramework = scanResult["testFramework"] as string | undefined;
    if (!pm || !testFramework) return null;
    return `${pm} test`;
  }

  async function verifyInWorktree(
    worktreePath: string,
    project: ProjectData,
  ): Promise<string | null> {
    const config = project.config ?? {};
    const scanResult = config["scanResult"] as Record<string, unknown> | undefined;

    const buildCmd = (config["buildCommand"] as string | undefined)
      ?? inferBuildCommand(scanResult);

    const testCmd = (config["testCommand"] as string | undefined)
      ?? inferTestCommand(scanResult);

    log.info({ projectId: project.id, buildCmd: buildCmd ?? "none", testCmd: testCmd ?? "none", worktreePath }, "Running verification");

    const errors: string[] = [];

    if (buildCmd) {
      log.debug({ projectId: project.id, buildCmd }, "Running build command");
      try {
        await execFileAsync("sh", ["-c", buildCmd], {
          cwd: worktreePath,
          timeout: 120_000,
          env: { ...process.env, CI: "true" },
        });
        log.info({ projectId: project.id }, "Build passed");
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        log.warn({ projectId: project.id, error: msg.slice(0, 500) }, "Build failed");
        errors.push(`Build failed: ${msg}`);
      }
    }

    if (testCmd) {
      log.debug({ projectId: project.id, testCmd }, "Running test command");
      try {
        await execFileAsync("sh", ["-c", testCmd], {
          cwd: worktreePath,
          timeout: 180_000,
          env: { ...process.env, CI: "true" },
        });
        log.info({ projectId: project.id }, "Tests passed");
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        log.warn({ projectId: project.id, error: msg.slice(0, 500) }, "Tests failed");
        errors.push(`Tests failed: ${msg}`);
      }
    }

    if (errors.length === 0) {
      log.info({ projectId: project.id }, "Verification passed");
    } else {
      log.warn({ projectId: project.id, errorCount: errors.length }, "Verification completed with failures");
    }

    return errors.length > 0 ? errors.join("\n") : null;
  }

  const executor: TaskExecutor = {
    async execute(taskId: string): Promise<ExecutionResult> {
      // Check concurrency limit
      if (executions.size >= maxConcurrency) {
        throw new Error(
          `Concurrency limit reached (${maxConcurrency}). Cannot execute task ${taskId}.`,
        );
      }

      // Check not already running
      if (executions.has(taskId)) {
        throw new Error(`Task ${taskId} is already being executed.`);
      }

      log.info({ taskId, activeExecutions: executions.size, maxConcurrency }, "Starting task execution");

      const startedAt = Date.now();
      const abortController = new AbortController();
      const emitter = new EventEmitter();
      const status: ExecutionStatus = {
        taskId,
        stage: "queued",
        startedAt,
        attempt: 1,
        abort: abortController,
        emitter,
      };
      executions.set(taskId, status);

      let workspace: WorkspaceHandle | undefined;
      let resolvedWs = workspacePlugin;

      try {
        // 1. Get task from DB, validate
        const rawTask = await taskStore.getTask(taskId);
        if (!rawTask) {
          log.error({ taskId }, "Task not found in database");
          throw new Error(`Task ${taskId} not found`);
        }
        const task = rawTask as TaskInput;
        log.debug({ taskId, title: task.title, projectId: task.projectId }, "Task loaded from DB");

        // 2. Get project
        const project = await projectStore.getProject(task.projectId);
        if (!project) {
          log.error({ taskId, projectId: task.projectId }, "Project not found");
          throw new Error(`Project ${task.projectId} not found for task ${taskId}`);
        }
        log.debug({ taskId, projectName: project.name, repoPath: project.repoPath }, "Project loaded");

        // 2b. Resolve plugins for this execution (per-task overrides > project defaults > daemon defaults)
        const taskRecord = task as unknown as Record<string, unknown>;
        const taskPluginSelection: PluginSelection = {
          agentPlugin: taskRecord["agentPlugin"] as string | undefined,
          runtimePlugin: taskRecord["runtimePlugin"] as string | undefined,
          workspacePlugin: taskRecord["workspacePlugin"] as string | undefined,
        };

        if (pluginLoader) {
          const resolved = resolvePlugins(pluginLoader, taskPluginSelection, project.config ?? undefined);
          status.resolvedAgent = resolved.agent;
          status.resolvedAgentName = resolved.agentName;
          resolvedWs = resolved.workspace;
          log.info({ taskId, agentPlugin: resolved.agentName, workspacePlugin: resolved.workspaceName, hasRuntime: !!resolved.runtime, overrides: taskPluginSelection }, "Plugins resolved");
        } else {
          status.resolvedAgent = agentPlugin;
          status.resolvedAgentName = "claude-code";
          log.debug({ taskId, agentPlugin: "claude-code" }, "Using default plugins — no plugin loader");
        }

        // 3. Create worktree
        setStage(taskId, "creating_workspace");
        const baseBranch = await detectDefaultBranch(project.repoPath);
        log.debug({ taskId, repoPath: project.repoPath, baseBranch }, "Creating workspace");
        workspace = await resolvedWs.create({
          repoPath: project.repoPath,
          taskId,
          baseBranch,
        });
        status.workspace = workspace;
        const worktreePath = resolvedWs.getPath(workspace);
        log.info({ taskId, branch: workspace.branch, worktreePath, baseBranch }, "Workspace created");

        // 4. Build context
        setStage(taskId, "building_context");
        log.debug({ taskId }, "Building agent context");
        const contextProject = { ...project, config: project.config ?? {} };
        const agentContext = await contextBuilder.build(task, contextProject);
        log.debug({ taskId, promptLength: agentContext.taskPrompt.length, rulesCount: agentContext.rules?.length ?? 0 }, "Agent context built");

        // Update task status to in_progress with startedAt timestamp
        await taskStore.updateTask(taskId, { status: "in_progress", startedAt: new Date() });

        // 5. Run agent with retry loop
        let parsed: ParsedOutput | undefined;
        let lastError: string | undefined;

        for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
          status.attempt = attempt;

          try {
            // On retry, prepend error context to the prompt
            let prompt = agentContext.taskPrompt;
            if (attempt > 1 && lastError) {
              log.warn({ taskId, attempt, previousError: lastError }, "Retrying task execution");
              prompt =
                `PREVIOUS ATTEMPT FAILED: ${lastError}. Please try a different approach.\n\n` +
                prompt;
              void eventBus.emit("task.retrying", {
                taskId,
                attempt,
                previousError: lastError,
              });
            }

            parsed = await runAgent(
              taskId,
              worktreePath,
              prompt,
              agentContext.rules,
              status,
              abortController.signal,
            );

            // Agent exited normally — break out of retry loop
            break;
          } catch (agentErr) {
            const agentError =
              agentErr instanceof Error ? agentErr.message : String(agentErr);

            // If cancelled, propagate immediately — no retry
            if (abortController.signal.aborted) {
              throw agentErr;
            }

            // Kill the stuck/failed agent before retrying or failing
            if (status.handle) {
              // Mark session as errored in DB
              if (agentSessionStore) {
                const sid = status.handle.sessionId;
                void agentSessionStore.updateSession(sid, {
                  status: "errored",
                  endedAt: new Date(),
                }).catch(() => {});
              }
              agentRegistry?.unregister(status.handle.sessionId);
              try {
                await killAgent(status.handle);
              } catch {
                // Best-effort kill
              }
              status.handle = undefined;
            }

            if (attempt < MAX_ATTEMPTS) {
              // Store error for retry context
              lastError = agentError;
              continue;
            }

            // Final attempt failed — mark as permanently failed
            lastError = agentError;
          }
        }

        // If we exhausted all attempts without success
        if (!parsed) {
          const duration = Date.now() - startedAt;
          const error = lastError ?? "Agent failed after all retry attempts";
          log.error({ taskId, error, duration }, "Task execution failed — retries exhausted");

          setStage(taskId, "failed");

          const result: ExecutionResult = {
            taskId,
            status: "failed",
            filesChanged: [],
            cost: { inputTokens: 0, outputTokens: 0, totalUsd: 0 },
            duration,
            error,
          };

          await taskStore.updateTask(taskId, {
            status: "failed",
            completedAt: new Date(),
            errorDetails: error,
          }).catch(() => {});

          void eventBus.emit("task.failed", result);

          // Signal SSE subscribers
          emitter.emit("fail", result);
          emitter.removeAllListeners();

          // Cleanup workspace on final failure
          if (workspace) {
            try {
              await resolvedWs.cleanup(workspace);
            } catch {
              // Best-effort cleanup
            }
          }

          return result;
        }

        // 6. Verify — run build/test commands if available
        setStage(taskId, "verifying");
        const verificationError = await verifyInWorktree(worktreePath, project);
        if (verificationError) {
          log.warn({ taskId, verificationError: verificationError.slice(0, 500) }, "Verification failed");
          void eventBus.emit("task.executing", {
            taskId,
            stage: `verification_warning: ${verificationError.slice(0, 200)}`,
          });
        }

        // 7. Commit changes in worktree
        setStage(taskId, "committing");
        const { hasChanges } = await commitChanges(worktreePath, task);

        // 8. Create PR if there are changes
        let prUrl: string | undefined;
        if (hasChanges) {
          setStage(taskId, "creating_pr");
          prUrl = await pushAndCreatePR(project, workspace, task);
        }

        // 9. Write cost event
        await writeCostEvent(taskId, parsed);

        // 10. Build result
        const duration = Date.now() - startedAt;
        const result: ExecutionResult = {
          taskId,
          status: "completed",
          prUrl,
          filesChanged: parsed.filesChanged,
          cost: {
            inputTokens: parsed.cost?.inputTokens ?? 0,
            outputTokens: parsed.cost?.outputTokens ?? 0,
            totalUsd: parsed.cost?.costUsd ?? 0,
          },
          duration,
        };

        // Update task status with completedAt timestamp
        await taskStore.updateTask(taskId, { status: "done", completedAt: new Date() });
        setStage(taskId, "completed");
        log.info({ taskId, duration, prUrl, filesChanged: parsed.filesChanged.length }, "Task execution completed");

        if (status.handle) agentRegistry?.unregister(status.handle.sessionId);
        void eventBus.emit("task.completed", result);
        void eventBus.emit("agent.completed", { handle: status.handle!, taskId });

        // Cleanup workspace on success
        if (workspace) {
          try {
            await resolvedWs.cleanup(workspace);
          } catch {
            // Best-effort cleanup
          }
        }

        // Signal SSE subscribers that execution is complete
        emitter.emit("done", result);
        emitter.removeAllListeners();

        return result;
      } catch (err) {
        const duration = Date.now() - startedAt;
        const error = err instanceof Error ? err.message : String(err);
        log.error({ err, taskId, duration }, "Task execution failed");

        setStage(taskId, "failed");

        const result: ExecutionResult = {
          taskId,
          status: "failed",
          filesChanged: [],
          cost: { inputTokens: 0, outputTokens: 0, totalUsd: 0 },
          duration,
          error,
        };

        void eventBus.emit("task.failed", result);

        // Signal SSE subscribers that execution failed
        emitter.emit("fail", result);
        emitter.removeAllListeners();

        // Try to update task status with completedAt
        try {
          await taskStore.updateTask(taskId, { status: "failed", completedAt: new Date(), errorDetails: error });
        } catch {
          // Best-effort status update
        }

        // Cleanup workspace on failure
        if (workspace) {
          try {
            await resolvedWs.cleanup(workspace);
          } catch {
            // Best-effort cleanup
          }
        }

        // Kill agent if running
        if (status.handle) {
          agentRegistry?.unregister(status.handle.sessionId);
          try {
            await killAgent(status.handle, status.resolvedAgent, runtimePlugin);
          } catch {
            // Best-effort kill
          }
        }

        throw err;
      } finally {
        executions.delete(taskId);
      }
    },

    async executeGroup(groupId: string): Promise<ExecutionResult[]> {
      log.info({ groupId }, "Starting group execution");

      if (!taskGroupStore) {
        throw new Error("Task group store not available");
      }

      const group = await taskGroupStore.get(groupId);
      if (!group) {
        log.error({ groupId }, "Task group not found");
        throw new Error(`Task group ${groupId} not found`);
      }

      const groupTasks = await taskGroupStore.getGroupTasks(groupId);
      if (groupTasks.length === 0) {
        log.error({ groupId }, "Task group has no tasks");
        throw new Error(`Task group ${groupId} has no tasks`);
      }

      const project = await projectStore.getProject(group.projectId);
      if (!project) {
        log.error({ groupId, projectId: group.projectId }, "Project not found for group");
        throw new Error(`Project ${group.projectId} not found for group ${groupId}`);
      }

      log.info({ groupId, groupTitle: group.title, projectId: project.id, projectName: project.name, taskCount: groupTasks.length, tasks: groupTasks.map((t) => ({ id: t.id, title: t.title })) }, "Group loaded — preparing execution");

      // Update group status
      await taskGroupStore.update(groupId, { status: "executing" });
      void eventBus.emit("task.executing", { taskId: groupId, stage: "group_started" });

      // Resolve plugins for this group (uses project-level defaults; individual tasks override further)
      let groupWs = workspacePlugin;
      let groupAgent = agentPlugin;
      let groupAgentName = "claude-code";
      if (pluginLoader) {
        // Groups use project-level defaults; per-task overrides happen inside the loop
        const resolved = resolvePlugins(pluginLoader, {}, project.config ?? undefined);
        groupWs = resolved.workspace;
        groupAgent = resolved.agent;
        groupAgentName = resolved.agentName;
        log.debug({ groupId, agentPlugin: groupAgentName }, "Plugins resolved for group");
      }

      // Create ONE workspace for the entire group
      const baseBranch = await detectDefaultBranch(project.repoPath);
      log.debug({ groupId, baseBranch, repoPath: project.repoPath }, "Creating shared workspace for group");
      const workspace = await groupWs.create({
        repoPath: project.repoPath,
        taskId: `group-${groupId}`,
        baseBranch,
      });
      const worktreePath = groupWs.getPath(workspace);
      log.info({ groupId, branch: workspace.branch, worktreePath }, "Shared workspace created for group");

      // Store branch name on group record
      await taskGroupStore.update(groupId, { branchName: workspace.branch });

      const results: ExecutionResult[] = [];

      try {
        // Execute each task SEQUENTIALLY in the shared worktree
        for (const task of groupTasks) {
          const taskStartedAt = Date.now();
          const abortController = new AbortController();
          const emitter = new EventEmitter();
          const taskStatus: ExecutionStatus = {
            taskId: task.id,
            stage: "queued",
            startedAt: taskStartedAt,
            attempt: 1,
            abort: abortController,
            emitter,
            workspace,
            resolvedAgent: groupAgent,
            resolvedAgentName: groupAgentName,
          };
          executions.set(task.id, taskStatus);

          try {
            const taskIndex = groupTasks.indexOf(task) + 1;
            log.info({ groupId, taskId: task.id, taskTitle: task.title, taskIndex, totalTasks: groupTasks.length }, "Starting group task");

            // Build context for this specific task
            setStage(task.id, "building_context");
            const contextProject = { ...project, config: project.config ?? {} };
            const taskInput = task as TaskInput;
            const agentContext = await contextBuilder.build(taskInput, contextProject);
            await taskStore.updateTask(task.id, { status: "in_progress", startedAt: new Date() });

            // Run agent in shared worktree
            setStage(task.id, "spawning_agent");
            let parsed: ParsedOutput | undefined;
            let lastError: string | undefined;

            for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
              taskStatus.attempt = attempt;
              try {
                let prompt = agentContext.taskPrompt;
                if (attempt > 1 && lastError) {
                  prompt = `PREVIOUS ATTEMPT FAILED: ${lastError}. Please try a different approach.\n\n` + prompt;
                }

                parsed = await runAgent(
                  task.id,
                  worktreePath,
                  prompt,
                  agentContext.rules,
                  taskStatus,
                  abortController.signal,
                );
                break;
              } catch (agentErr) {
                if (abortController.signal.aborted) throw agentErr;

                if (taskStatus.handle) {
                  agentRegistry?.unregister(taskStatus.handle.sessionId);
                  try { await killAgent(taskStatus.handle); } catch { /* best-effort */ }
                  taskStatus.handle = undefined;
                }

                if (attempt < MAX_ATTEMPTS) {
                  lastError = agentErr instanceof Error ? agentErr.message : String(agentErr);
                  continue;
                }
                lastError = agentErr instanceof Error ? agentErr.message : String(agentErr);
              }
            }

            if (!parsed) {
              throw new Error(lastError ?? "Agent failed after all retry attempts");
            }

            // Commit changes for THIS task
            setStage(task.id, "committing");
            await commitChanges(worktreePath, taskInput);

            // Write cost
            await writeCostEvent(task.id, parsed);

            const duration = Date.now() - taskStartedAt;
            const result: ExecutionResult = {
              taskId: task.id,
              status: "completed",
              filesChanged: parsed.filesChanged,
              cost: {
                inputTokens: parsed.cost?.inputTokens ?? 0,
                outputTokens: parsed.cost?.outputTokens ?? 0,
                totalUsd: parsed.cost?.costUsd ?? 0,
              },
              duration,
            };

            await taskStore.updateTask(task.id, { status: "done", completedAt: new Date() });
            setStage(task.id, "completed");
            log.info({ groupId, taskId: task.id, duration, filesChanged: parsed.filesChanged.length, cost: result.cost }, "Group task completed");

            if (taskStatus.handle) agentRegistry?.unregister(taskStatus.handle.sessionId);
            void eventBus.emit("task.completed", result);
            emitter.emit("done", result);
            emitter.removeAllListeners();
            results.push(result);
          } catch (err) {
            // Individual task failed — stop group execution
            const duration = Date.now() - taskStartedAt;
            const error = err instanceof Error ? err.message : String(err);
            log.error({ groupId, taskId: task.id, error, duration }, "Group task failed — stopping group execution");
            const result: ExecutionResult = {
              taskId: task.id,
              status: "failed",
              filesChanged: [],
              cost: { inputTokens: 0, outputTokens: 0, totalUsd: 0 },
              duration,
              error,
            };
            results.push(result);
            void eventBus.emit("task.failed", result);
            emitter.emit("fail", result);
            emitter.removeAllListeners();
            await taskStore.updateTask(task.id, { status: "failed", completedAt: new Date() }).catch(() => {});

            if (taskStatus.handle) {
              agentRegistry?.unregister(taskStatus.handle.sessionId);
              try { await killAgent(taskStatus.handle); } catch { /* best-effort */ }
            }

            // Stop group execution on first failure
            break;
          } finally {
            executions.delete(task.id);
          }
        }

        // After all tasks: push + create PR if any tasks succeeded with changes
        const anySucceeded = results.some((r) => r.status === "completed");
        const allSucceeded = results.every((r) => r.status === "completed");
        const succeededCount = results.filter((r) => r.status === "completed").length;
        const failedCount = results.filter((r) => r.status === "failed").length;
        log.info({ groupId, succeededCount, failedCount, allSucceeded }, "All group tasks processed — creating PR");
        let prUrl: string | undefined;

        if (anySucceeded) {
          // Build a combined PR body listing all tasks
          const taskList = groupTasks
            .map((t) => {
              const r = results.find((r) => r.taskId === t.id);
              const check = r?.status === "completed" ? "x" : " ";
              return `- [${check}] ${t.title} (\`${t.id}\`)`;
            })
            .join("\n");

          const prBody = `## Task Group: ${group.title}\n\n${group.description ?? ""}\n\n### Tasks\n${taskList}\n\nAutomated by Fennec task executor (group ${groupId})`;

          prUrl = await pushAndCreatePR(project, workspace, {
            id: groupId,
            projectId: group.projectId,
            title: group.title,
            description: prBody,
          } as TaskInput);
        }

        // Update group with result
        await taskGroupStore.update(groupId, {
          status: allSucceeded ? "completed" : "failed",
          prUrl: prUrl ?? null,
        });

        // Stamp prUrl on all successful results
        if (prUrl) {
          for (const r of results) {
            if (r.status === "completed") r.prUrl = prUrl;
          }
        }

        log.info({ groupId, taskCount: groupTasks.length, succeeded: results.filter(r => r.status === "completed").length, failed: results.filter(r => r.status === "failed").length, prUrl }, "Group execution finished");

        void eventBus.emit("task.executing", {
          taskId: groupId,
          stage: allSucceeded ? "group_completed" : "group_failed",
        });

        // Cleanup workspace
        try {
          await groupWs.cleanup(workspace);
        } catch {
          // Best-effort
        }

        return results;
      } catch (err) {
        // Fatal error during group execution
        await taskGroupStore.update(groupId, { status: "failed" }).catch(() => {});

        try {
          await groupWs.cleanup(workspace);
        } catch {
          // Best-effort
        }

        throw err;
      }
    },

    async cancel(taskId: string): Promise<void> {
      log.info({ taskId }, "Cancelling task execution");

      const status = executions.get(taskId);
      if (!status) {
        throw new Error(`No active execution for task ${taskId}`);
      }

      // Abort the execution loop
      status.abort?.abort();

      // Kill agent if running
      if (status.handle) {
        log.debug({ taskId, pid: status.handle.pid }, "Killing agent for cancelled task");
        agentRegistry?.unregister(status.handle.sessionId);
        await killAgent(status.handle, status.resolvedAgent, runtimePlugin);
      }

      // Cleanup workspace — use default workspace plugin for cancel since resolved is not stored
      if (status.workspace) {
        log.debug({ taskId, branch: status.workspace.branch }, "Cleaning up workspace for cancelled task");
        await workspacePlugin.cleanup(status.workspace);
      }

      executions.delete(taskId);

      // Reset task status
      try {
        await taskStore.updateTask(taskId, { status: "open" });
      } catch {
        // Best-effort
      }

      const duration = Date.now() - status.startedAt;
      log.info({ taskId, duration, stage: status.stage }, "Task execution cancelled");

      const cancelResult = {
        taskId,
        status: "failed" as const,
        filesChanged: [],
        cost: { inputTokens: 0, outputTokens: 0, totalUsd: 0 },
        duration,
        error: "Cancelled by user",
      };
      void eventBus.emit("task.failed", cancelResult);
      status.emitter?.emit("fail", cancelResult);
      status.emitter?.removeAllListeners();
    },

    getStatus(taskId: string): ExecutionStatus | undefined {
      return executions.get(taskId);
    },

    activeCount(): number {
      return executions.size;
    },

    async sendToAgent(taskId: string, message: string): Promise<void> {
      const status = executions.get(taskId);
      if (!status?.handle) {
        throw new Error(`No active agent for task ${taskId}`);
      }
      const agent = status.resolvedAgent ?? agentPlugin;
      await agent.send(status.handle, message);
    },

    getEmitter(taskId: string): EventEmitter | undefined {
      return executions.get(taskId)?.emitter;
    },
  };

  return executor;
}
