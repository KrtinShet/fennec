/**
 * Parallel Executor — spawns multiple agents concurrently in separate worktrees,
 * monitors them simultaneously, and auto-merges their branches when all complete.
 *
 * Works with the existing TaskExecutor for individual task execution, adding
 * orchestration of concurrent execution and merge logic on top.
 */

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import pino from "pino";
import type { Logger } from "../logger.js";

const execFileAsync = promisify(execFile);

// ── Types ──────────────────────────────────────────────

export type TaskStatus = "pending" | "running" | "completed" | "failed";

export interface TaskResult {
  taskId: string;
  status: "completed" | "failed";
  error?: string;
  duration: number;
}

export interface GroupStatus {
  groupId: string;
  status: "pending" | "running" | "merging" | "completed" | "failed";
  tasks: Array<{
    id: string;
    title: string;
    status: TaskStatus;
    error?: string;
  }>;
  startedAt: number;
  completedAt?: number;
  mergeResult?: MergeResult;
}

export interface MergeResult {
  success: boolean;
  mergedBranches: string[];
  conflicts: Array<{ branch: string; error: string }>;
  targetBranch: string;
}

export interface GroupExecutionResult {
  groupId: string;
  status: "completed" | "failed" | "partial";
  tasks: TaskResult[];
  mergeResult?: MergeResult;
  duration: number;
}

// ── Deps ───────────────────────────────────────────────

export interface ParallelExecutorTaskExecutor {
  execute(taskId: string): Promise<{
    taskId: string;
    status: "completed" | "failed";
    error?: string;
    duration: number;
  }>;
}

export interface ParallelExecutorEventBus {
  emit(event: string, data: unknown): void;
}

export interface ParallelExecutorDeps {
  taskExecutor: ParallelExecutorTaskExecutor;
  eventBus: ParallelExecutorEventBus;
  log?: Logger;
}

// ── Implementation ─────────────────────────────────────

const DEFAULT_MAX_CONCURRENCY = 4;

export function createParallelExecutor(deps: ParallelExecutorDeps) {
  const { taskExecutor, eventBus } = deps;
  const log = deps.log ?? pino({ name: "parallel-executor", level: "info" });

  const groups = new Map<string, GroupStatus>();

  async function gitInDir(
    cwd: string,
    args: string[],
  ): Promise<{ stdout: string; stderr: string }> {
    return execFileAsync("git", args, { cwd });
  }

  async function mergeBranches(
    repoPath: string,
    branches: string[],
    targetBranch: string,
  ): Promise<MergeResult> {
    const result: MergeResult = {
      success: true,
      mergedBranches: [],
      conflicts: [],
      targetBranch,
    };

    // Switch to the target branch
    try {
      await gitInDir(repoPath, ["checkout", targetBranch]);
      log.debug({ targetBranch, repoPath }, "Checked out target branch");
    } catch (err: unknown) {
      // If target branch doesn't exist, create it
      try {
        await gitInDir(repoPath, ["checkout", "-b", targetBranch]);
        log.debug({ targetBranch, repoPath }, "Created and checked out target branch");
      } catch (createErr: unknown) {
        const msg = createErr instanceof Error ? createErr.message : "Failed to create target branch";
        log.error({ err: createErr, targetBranch }, "Failed to checkout or create target branch");
        result.success = false;
        result.conflicts.push({ branch: targetBranch, error: msg });
        return result;
      }
    }

    // Merge each branch one by one
    for (const branch of branches) {
      try {
        await gitInDir(repoPath, ["merge", branch, "--no-edit"]);
        result.mergedBranches.push(branch);
        log.info({ branch, targetBranch }, "Branch merged successfully");
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Merge failed";
        log.warn({ branch, targetBranch, error: msg }, "Merge conflict detected");

        // Attempt auto-resolution
        try {
          await gitInDir(repoPath, ["merge", "--abort"]);
          log.debug({ branch }, "Merge aborted after conflict");
        } catch {
          // Ignore abort failures
        }

        result.conflicts.push({ branch, error: msg });
        result.success = result.conflicts.length === 0;
      }
    }

    result.success = result.conflicts.length === 0;
    return result;
  }

  async function executeGroup(
    tasks: Array<{ id: string; title: string }>,
    options?: {
      maxConcurrency?: number;
      autoMerge?: boolean;
      targetBranch?: string;
      repoPath?: string;
    },
  ): Promise<GroupExecutionResult> {
    const maxConcurrency = options?.maxConcurrency ?? DEFAULT_MAX_CONCURRENCY;
    const autoMerge = options?.autoMerge ?? true;
    const targetBranch = options?.targetBranch ?? "main";
    const groupId = `group-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    log.info({
      groupId,
      taskCount: tasks.length,
      maxConcurrency,
      autoMerge,
      targetBranch,
    }, "Starting parallel group execution");

    const groupStatus: GroupStatus = {
      groupId,
      status: "running",
      tasks: tasks.map((t) => ({ id: t.id, title: t.title, status: "pending" as TaskStatus })),
      startedAt: Date.now(),
    };
    groups.set(groupId, groupStatus);

    eventBus.emit("group:started", { groupId, taskCount: tasks.length });

    const results: TaskResult[] = [];
    const worktreeBranches: string[] = [];

    // Execute tasks with concurrency limit
    const executing = new Set<Promise<void>>();
    const taskQueue = [...tasks];

    async function runTask(task: { id: string; title: string }): Promise<void> {
      const taskEntry = groupStatus.tasks.find((t) => t.id === task.id);
      if (taskEntry) taskEntry.status = "running";

      eventBus.emit("group:task_started", { groupId, taskId: task.id });

      const startTime = Date.now();

      try {
        const result = await taskExecutor.execute(task.id);
        const taskResult: TaskResult = {
          taskId: task.id,
          status: result.status,
          error: result.error,
          duration: result.duration,
        };
        results.push(taskResult);

        if (taskEntry) {
          taskEntry.status = result.status === "completed" ? "completed" : "failed";
          if (result.error) taskEntry.error = result.error;
        }

        // Track the branch name for merging
        worktreeBranches.push(`fennec/${task.id}`);

        eventBus.emit("group:task_completed", {
          groupId,
          taskId: task.id,
          status: result.status,
        });

        log.info({
          groupId,
          taskId: task.id,
          status: result.status,
          duration: result.duration,
        }, "Task completed in group");
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : "Task execution failed";
        const taskResult: TaskResult = {
          taskId: task.id,
          status: "failed",
          error: errorMsg,
          duration: Date.now() - startTime,
        };
        results.push(taskResult);

        if (taskEntry) {
          taskEntry.status = "failed";
          taskEntry.error = errorMsg;
        }

        eventBus.emit("group:task_failed", {
          groupId,
          taskId: task.id,
          error: errorMsg,
        });

        log.error({
          groupId,
          taskId: task.id,
          error: errorMsg,
        }, "Task failed in group");
      }
    }

    // Process tasks with concurrency control
    for (const task of taskQueue) {
      if (executing.size >= maxConcurrency) {
        await Promise.race(executing);
      }

      const promise = runTask(task).then(() => {
        executing.delete(promise);
      });
      executing.add(promise);
    }

    // Wait for all remaining tasks
    await Promise.all(executing);

    const completedTasks = results.filter((r) => r.status === "completed");
    const failedTasks = results.filter((r) => r.status === "failed");

    log.info({
      groupId,
      total: tasks.length,
      completed: completedTasks.length,
      failed: failedTasks.length,
    }, "All tasks in group finished");

    // Auto-merge if enabled and there are completed tasks with branches
    let mergeResult: MergeResult | undefined;
    if (autoMerge && completedTasks.length > 0 && options?.repoPath) {
      groupStatus.status = "merging";
      eventBus.emit("group:merging", { groupId, branchCount: completedTasks.length });

      const completedBranches = completedTasks.map((t) => `fennec/${t.taskId}`);
      mergeResult = await mergeBranches(
        options.repoPath,
        completedBranches,
        targetBranch,
      );

      groupStatus.mergeResult = mergeResult;

      if (mergeResult.success) {
        log.info({
          groupId,
          mergedBranches: mergeResult.mergedBranches.length,
          targetBranch,
        }, "All branches merged successfully");
      } else {
        log.warn({
          groupId,
          mergedBranches: mergeResult.mergedBranches.length,
          conflicts: mergeResult.conflicts.length,
          targetBranch,
        }, "Some branches had merge conflicts");
      }

      eventBus.emit("group:merge_completed", {
        groupId,
        success: mergeResult.success,
        mergedCount: mergeResult.mergedBranches.length,
        conflictCount: mergeResult.conflicts.length,
      });
    }

    const duration = Date.now() - groupStatus.startedAt;
    const overallStatus: "completed" | "failed" | "partial" =
      failedTasks.length === 0
        ? "completed"
        : completedTasks.length === 0
          ? "failed"
          : "partial";

    groupStatus.status = overallStatus === "partial" ? "completed" : overallStatus;
    groupStatus.completedAt = Date.now();

    eventBus.emit("group:completed", {
      groupId,
      status: overallStatus,
      duration,
      taskResults: results.length,
    });

    log.info({
      groupId,
      status: overallStatus,
      duration,
      completedTasks: completedTasks.length,
      failedTasks: failedTasks.length,
    }, "Group execution finished");

    return {
      groupId,
      status: overallStatus,
      tasks: results,
      mergeResult,
      duration,
    };
  }

  function getStatus(groupId: string): GroupStatus | undefined {
    return groups.get(groupId);
  }

  return { executeGroup, getStatus };
}
