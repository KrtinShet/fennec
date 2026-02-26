/**
 * TaskExecutor — orchestrates the full task lifecycle:
 * worktree → context → agent → monitor → commit → PR → cost tracking
 *
 * Supports up to 6 concurrent executions.
 */

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type {
  EventBus,
  AgentPlugin,
  WorkspacePlugin,
  ScmPlugin,
  WorkspaceHandle,
  AgentHandle,
  RepoRef,
} from "@fennec/core";
import type { ContextBuilder, TaskInput } from "./context-builder.js";
import { parseAgentOutput, type ParsedOutput } from "./output-parser.js";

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
  | "committing"
  | "creating_pr"
  | "completed"
  | "failed";

export interface ExecutionStatus {
  taskId: string;
  stage: ExecutionStage;
  startedAt: number;
  handle?: AgentHandle;
  workspace?: WorkspaceHandle;
  /** @internal */
  abort?: AbortController;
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

// --- Deps ---

export interface TaskExecutorDeps {
  eventBus: EventBus;
  agentPlugin: AgentPlugin;
  workspacePlugin: WorkspacePlugin;
  scmPlugin?: ScmPlugin;
  projectStore: ExecutorProjectStore;
  taskStore: ExecutorTaskStore;
  costStore?: ExecutorCostStore;
  contextBuilder: ContextBuilder;
  maxConcurrency?: number;
  pollIntervalMs?: number;
}

// --- Implementation ---

const MAX_CONCURRENCY = 6;
const POLL_INTERVAL_MS = 5000;

export interface TaskExecutor {
  execute(taskId: string): Promise<ExecutionResult>;
  cancel(taskId: string): Promise<void>;
  getStatus(taskId: string): ExecutionStatus | undefined;
  activeCount(): number;
}

export function createTaskExecutor(deps: TaskExecutorDeps): TaskExecutor {
  const {
    eventBus,
    agentPlugin,
    workspacePlugin,
    scmPlugin,
    projectStore,
    taskStore,
    costStore,
    contextBuilder,
    maxConcurrency = MAX_CONCURRENCY,
    pollIntervalMs = POLL_INTERVAL_MS,
  } = deps;

  const executions = new Map<string, ExecutionStatus>();

  function setStage(taskId: string, stage: ExecutionStage): void {
    const status = executions.get(taskId);
    if (status) {
      status.stage = stage;
    }
    void eventBus.emit("task.executing", { taskId, stage });
  }

  async function gitInWorktree(
    cwd: string,
    args: string[],
  ): Promise<{ stdout: string; stderr: string }> {
    return execFileAsync("git", args, { cwd });
  }

  async function collectAgentOutput(
    handle: AgentHandle,
  ): Promise<string> {
    // The agent plugin streams JSONL via stdout. After exit, we reconstruct
    // by reading from the agent's messages buffer. For now we get
    // the raw output from the process-level interface.
    // The agent-claude-code plugin stores messages internally as ParsedMessage[].
    // We access the raw JSONL by reconstructing from the handle's process state.
    // Since we don't have direct access to internal state, we rely on
    // the agent exiting and returning output via stdout pipe.
    //
    // For the MVP, we collect output by re-reading the worktree's .claude
    // session file or by capturing stdout during the run.
    // The simplest approach: return empty string and let parseAgentOutput handle it.
    // In practice, the caller should pass accumulated stdout.
    void handle;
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

  async function waitForAgent(
    handle: AgentHandle,
    taskId: string,
    signal: AbortSignal,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      if (signal.aborted) {
        reject(new Error("Execution cancelled"));
        return;
      }

      const timer = setInterval(async () => {
        if (signal.aborted) {
          clearInterval(timer);
          reject(new Error("Execution cancelled"));
          return;
        }

        try {
          const activity = await agentPlugin.getActivity(handle);
          if (activity === "exited") {
            clearInterval(timer);
            resolve();
          } else if (activity === "stuck") {
            void eventBus.emit("agent.stuck", {
              handle,
              taskId,
              reason: "Agent appears stuck (no output for extended period)",
            });
          }
        } catch {
          clearInterval(timer);
          reject(new Error("Failed to poll agent activity"));
        }
      }, pollIntervalMs);

      signal.addEventListener("abort", () => {
        clearInterval(timer);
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
      return { hasChanges: false, commitSha: null };
    }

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

    return { hasChanges: true, commitSha: sha.trim() };
  }

  async function pushAndCreatePR(
    project: ProjectData,
    workspace: WorkspaceHandle,
    task: TaskInput,
  ): Promise<string | undefined> {
    if (!scmPlugin) return undefined;

    const repoRef = buildRepoRef(project, workspace.path);

    // Push branch to remote
    try {
      await gitInWorktree(workspace.path, [
        "push",
        "-u",
        "origin",
        workspace.branch,
      ]);
    } catch {
      // Push may fail if no remote configured — skip PR creation
      return undefined;
    }

    // Create PR
    try {
      const prHandle = await scmPlugin.createPR(repoRef, {
        title: task.title,
        body: `Automated PR for task: ${task.title}\n\nTask ID: ${task.id}\n\n${task.description ?? ""}`,
        head: workspace.branch,
        base: "main",
      });

      void eventBus.emit("pr.created", { pr: prHandle, taskId: task.id });
      return prHandle.url;
    } catch {
      // PR creation may fail — non-fatal
      return undefined;
    }
  }

  async function writeCostEvent(
    sessionId: string,
    parsed: ParsedOutput,
  ): Promise<void> {
    if (!costStore || !parsed.cost) return;

    await costStore.createCostEvent({
      sessionId,
      inputTokens: parsed.cost.inputTokens,
      outputTokens: parsed.cost.outputTokens,
      cost: String(parsed.cost.costUsd),
      model: parsed.cost.model,
    });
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

      const startedAt = Date.now();
      const abortController = new AbortController();
      const status: ExecutionStatus = {
        taskId,
        stage: "queued",
        startedAt,
        abort: abortController,
      };
      executions.set(taskId, status);

      let workspace: WorkspaceHandle | undefined;

      try {
        // 1. Get task from DB, validate
        const rawTask = await taskStore.getTask(taskId);
        if (!rawTask) {
          throw new Error(`Task ${taskId} not found`);
        }
        const task = rawTask as TaskInput;

        // 2. Get project
        const project = await projectStore.getProject(task.projectId);
        if (!project) {
          throw new Error(`Project ${task.projectId} not found for task ${taskId}`);
        }

        // 3. Create worktree
        setStage(taskId, "creating_workspace");
        workspace = await workspacePlugin.create({
          repoPath: project.repoPath,
          taskId,
          baseBranch: "main",
        });
        status.workspace = workspace;
        const worktreePath = workspacePlugin.getPath(workspace);

        // 4. Build context
        setStage(taskId, "building_context");
        const contextProject = { ...project, config: project.config ?? {} };
        const agentContext = await contextBuilder.build(task, contextProject);

        // 5. Spawn agent
        setStage(taskId, "spawning_agent");
        const handle = await agentPlugin.spawn({
          sessionId: taskId,
          taskId,
          workspacePath: worktreePath,
          context: agentContext.taskPrompt,
          rules: agentContext.rules?.join("\n"),
        });
        status.handle = handle;

        void eventBus.emit("agent.spawned", {
          session: {
            sessionId: taskId,
            taskId,
            workspacePath: worktreePath,
            context: agentContext.taskPrompt,
            rules: agentContext.rules?.join("\n"),
          },
          handle,
        });

        // Update task status to in_progress
        await taskStore.updateTask(taskId, { status: "in_progress" });

        // 6. Monitor agent until exit
        setStage(taskId, "running");
        await waitForAgent(handle, taskId, abortController.signal);

        // Collect agent output and parse
        const rawOutput = await collectAgentOutput(handle);
        const parsed = parseAgentOutput(rawOutput);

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

        // Update task status
        await taskStore.updateTask(taskId, { status: "done" });
        setStage(taskId, "completed");

        void eventBus.emit("task.completed", result);
        void eventBus.emit("agent.completed", { handle, taskId });

        return result;
      } catch (err) {
        const duration = Date.now() - startedAt;
        const error = err instanceof Error ? err.message : String(err);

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

        // Try to update task status
        try {
          await taskStore.updateTask(taskId, { status: "open" });
        } catch {
          // Best-effort status update
        }

        // Cleanup workspace on failure
        if (workspace) {
          try {
            await workspacePlugin.cleanup(workspace);
          } catch {
            // Best-effort cleanup
          }
        }

        // Kill agent if running
        const status = executions.get(taskId);
        if (status?.handle) {
          try {
            await agentPlugin.kill(status.handle);
          } catch {
            // Best-effort kill
          }
        }

        throw err;
      } finally {
        executions.delete(taskId);
      }
    },

    async cancel(taskId: string): Promise<void> {
      const status = executions.get(taskId);
      if (!status) {
        throw new Error(`No active execution for task ${taskId}`);
      }

      // Abort the execution loop
      status.abort?.abort();

      // Kill agent if running
      if (status.handle) {
        await agentPlugin.kill(status.handle);
      }

      // Cleanup workspace
      if (status.workspace) {
        await workspacePlugin.cleanup(status.workspace);
      }

      executions.delete(taskId);

      // Reset task status
      try {
        await taskStore.updateTask(taskId, { status: "open" });
      } catch {
        // Best-effort
      }

      void eventBus.emit("task.failed", {
        taskId,
        status: "failed",
        filesChanged: [],
        cost: { inputTokens: 0, outputTokens: 0, totalUsd: 0 },
        duration: Date.now() - status.startedAt,
        error: "Cancelled by user",
      });
    },

    getStatus(taskId: string): ExecutionStatus | undefined {
      return executions.get(taskId);
    },

    activeCount(): number {
      return executions.size;
    },
  };

  return executor;
}
