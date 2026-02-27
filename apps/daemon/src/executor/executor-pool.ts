import type { TaskExecutor } from "./task-executor.js";
import type { AgentPool } from "../scheduler.js";

/**
 * Adapter that connects the Scheduler's AgentPool interface
 * to the TaskExecutor's execute() method.
 */
export class ExecutorPool implements AgentPool {
  constructor(private executor: TaskExecutor) {}

  availableSlots(): number {
    // TaskExecutor has maxConcurrency of 6
    return Math.max(0, 6 - this.executor.activeCount());
  }

  async assign(taskId: string, _projectId: string): Promise<string> {
    // Fire-and-forget — scheduler doesn't wait for execution to finish.
    // Errors are handled inside executor and emitted as events.
    void this.executor.execute(taskId).catch(() => {
      // Swallow — TaskExecutor emits task.failed event internally
    });
    return taskId;
  }
}
