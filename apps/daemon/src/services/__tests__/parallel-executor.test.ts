import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createParallelExecutor,
  type ParallelExecutorDeps,
  type ParallelExecutorTaskExecutor,
  type ParallelExecutorEventBus,
} from "../parallel-executor.js";

// ── Helpers ────────────────────────────────────────────

function makeDeps(overrides?: Partial<ParallelExecutorDeps>): ParallelExecutorDeps {
  return {
    taskExecutor: {
      execute: vi.fn().mockImplementation(async (taskId: string) => ({
        taskId,
        status: "completed" as const,
        duration: 1000,
      })),
    },
    eventBus: {
      emit: vi.fn(),
    },
    ...overrides,
  };
}

function makeTasks(count: number): Array<{ id: string; title: string }> {
  return Array.from({ length: count }, (_, i) => ({
    id: `task-${i + 1}`,
    title: `Task ${i + 1}`,
  }));
}

// ── Tests ──────────────────────────────────────────────

describe("ParallelExecutor", () => {
  let deps: ParallelExecutorDeps;

  beforeEach(() => {
    deps = makeDeps();
  });

  describe("executeGroup", () => {
    it("executes all tasks and returns completed status", async () => {
      const executor = createParallelExecutor(deps);
      const tasks = makeTasks(3);

      const result = await executor.executeGroup(tasks);

      expect(result.status).toBe("completed");
      expect(result.tasks).toHaveLength(3);
      expect(result.tasks.every((t) => t.status === "completed")).toBe(true);
      expect(result.duration).toBeGreaterThanOrEqual(0);
      expect(result.groupId).toBeTruthy();
    });

    it("calls taskExecutor.execute for each task", async () => {
      const executor = createParallelExecutor(deps);
      const tasks = makeTasks(3);

      await executor.executeGroup(tasks);

      expect(deps.taskExecutor.execute).toHaveBeenCalledTimes(3);
      expect(deps.taskExecutor.execute).toHaveBeenCalledWith("task-1");
      expect(deps.taskExecutor.execute).toHaveBeenCalledWith("task-2");
      expect(deps.taskExecutor.execute).toHaveBeenCalledWith("task-3");
    });

    it("returns failed status when all tasks fail", async () => {
      deps = makeDeps({
        taskExecutor: {
          execute: vi.fn().mockRejectedValue(new Error("Agent crashed")),
        },
      });

      const executor = createParallelExecutor(deps);
      const tasks = makeTasks(2);

      const result = await executor.executeGroup(tasks);

      expect(result.status).toBe("failed");
      expect(result.tasks).toHaveLength(2);
      expect(result.tasks.every((t) => t.status === "failed")).toBe(true);
      expect(result.tasks[0]!.error).toBe("Agent crashed");
    });

    it("returns partial status when some tasks fail", async () => {
      let callCount = 0;
      deps = makeDeps({
        taskExecutor: {
          execute: vi.fn().mockImplementation(async (taskId: string) => {
            callCount++;
            if (callCount === 2) {
              throw new Error("This task failed");
            }
            return { taskId, status: "completed" as const, duration: 500 };
          }),
        },
      });

      const executor = createParallelExecutor(deps);
      const tasks = makeTasks(3);

      const result = await executor.executeGroup(tasks);

      expect(result.status).toBe("partial");
      expect(result.tasks.filter((t) => t.status === "completed")).toHaveLength(2);
      expect(result.tasks.filter((t) => t.status === "failed")).toHaveLength(1);
    });

    it("respects maxConcurrency option", async () => {
      const concurrentCounts: number[] = [];
      let running = 0;

      deps = makeDeps({
        taskExecutor: {
          execute: vi.fn().mockImplementation(async (taskId: string) => {
            running++;
            concurrentCounts.push(running);
            await new Promise((resolve) => setTimeout(resolve, 50));
            running--;
            return { taskId, status: "completed" as const, duration: 50 };
          }),
        },
      });

      const executor = createParallelExecutor(deps);
      const tasks = makeTasks(6);

      await executor.executeGroup(tasks, { maxConcurrency: 2 });

      // The max concurrent should not exceed 2
      expect(Math.max(...concurrentCounts)).toBeLessThanOrEqual(2);
    });

    it("emits group lifecycle events", async () => {
      const executor = createParallelExecutor(deps);
      const tasks = makeTasks(2);

      await executor.executeGroup(tasks);

      const emitCalls = (deps.eventBus.emit as ReturnType<typeof vi.fn>).mock.calls;
      const eventNames = emitCalls.map((c: unknown[]) => c[0]);

      expect(eventNames).toContain("group:started");
      expect(eventNames).toContain("group:task_started");
      expect(eventNames).toContain("group:task_completed");
      expect(eventNames).toContain("group:completed");
    });

    it("handles empty task list", async () => {
      const executor = createParallelExecutor(deps);
      const result = await executor.executeGroup([]);

      expect(result.status).toBe("completed");
      expect(result.tasks).toHaveLength(0);
    });

    it("handles tasks that return failed status without throwing", async () => {
      deps = makeDeps({
        taskExecutor: {
          execute: vi.fn().mockResolvedValue({
            taskId: "task-1",
            status: "failed",
            error: "Tests did not pass",
            duration: 2000,
          }),
        },
      });

      const executor = createParallelExecutor(deps);
      const tasks = makeTasks(1);

      const result = await executor.executeGroup(tasks);

      expect(result.status).toBe("failed");
      expect(result.tasks[0]!.error).toBe("Tests did not pass");
    });
  });

  describe("getStatus", () => {
    it("returns status for an executing group", async () => {
      let resolveTask: (() => void) | undefined;
      const taskPromise = new Promise<void>((resolve) => {
        resolveTask = resolve;
      });

      deps = makeDeps({
        taskExecutor: {
          execute: vi.fn().mockImplementation(async (taskId: string) => {
            await taskPromise;
            return { taskId, status: "completed" as const, duration: 100 };
          }),
        },
      });

      const executor = createParallelExecutor(deps);
      const tasks = makeTasks(1);

      const execPromise = executor.executeGroup(tasks);

      // Allow the task to start
      await new Promise((resolve) => setTimeout(resolve, 10));

      // Find the group ID from emitted events
      const emitCalls = (deps.eventBus.emit as ReturnType<typeof vi.fn>).mock.calls;
      const startedEvent = emitCalls.find((c: unknown[]) => c[0] === "group:started");
      const groupId = (startedEvent?.[1] as { groupId: string })?.groupId;

      expect(groupId).toBeTruthy();
      const status = executor.getStatus(groupId!);
      expect(status).toBeDefined();
      expect(status!.status).toBe("running");
      expect(status!.tasks).toHaveLength(1);

      // Let the task complete
      resolveTask!();
      await execPromise;
    });

    it("returns undefined for unknown group", () => {
      const executor = createParallelExecutor(deps);
      expect(executor.getStatus("nonexistent")).toBeUndefined();
    });
  });
});
