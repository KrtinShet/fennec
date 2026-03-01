import type { EventBus } from "@fennec/core";
import type { DaemonConfig } from "./config.js";
import type { Logger } from "./logger.js";

export interface TaskRecord {
  id: string;
  projectId: string;
  status: string;
  priority: string;
  deps: string[];
  groupId?: string | null;
}

export interface TaskStore {
  listPendingTasks(): Promise<TaskRecord[]>;
  getTaskStatus(taskId: string): Promise<string | null>;
  updateTaskStatus(taskId: string, status: string): Promise<void>;
}

export interface AgentPool {
  availableSlots(): number;
  assign(taskId: string, projectId: string): Promise<string>;
}

export class Scheduler {
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  constructor(
    private config: DaemonConfig,
    private eventBus: EventBus,
    private log: Logger,
    private store: TaskStore | null = null,
    private pool: AgentPool | null = null,
  ) {}

  setStore(store: TaskStore): void {
    this.store = store;
  }

  setAgentPool(pool: AgentPool): void {
    this.pool = pool;
  }

  start(): void {
    if (this.running) return;
    this.running = true;

    this.log.info(
      { intervalMs: this.config.scheduler.intervalMs },
      "Scheduler started",
    );

    this.timer = setInterval(() => {
      void this.tick();
    }, this.config.scheduler.intervalMs);

    // Run immediately on start
    void this.tick();
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;

    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }

    this.log.info("Scheduler stopped");
  }

  private async tick(): Promise<void> {
    if (!this.store || !this.pool) return;

    try {
      const available = this.pool.availableSlots();

      const pending = await this.store.listPendingTasks();

      this.log.debug(
        { availableSlots: available, pendingTasks: pending.length },
        "Scheduler tick fired",
      );

      if (available <= 0) {
        this.log.debug("No available slots, skipping tick");
        return;
      }

      // Skip tasks that belong to a group — they're executed via executeGroup()
      const standalone = pending.filter((t) => !t.groupId);
      const skippedGroupCount = pending.length - standalone.length;
      const schedulable = await this.filterReady(standalone);

      this.log.debug(
        {
          pendingTotal: pending.length,
          standalone: standalone.length,
          skippedDueToGroup: skippedGroupCount,
          schedulable: schedulable.length,
          blockedByDeps: standalone.length - schedulable.length,
        },
        "Tick filtering complete",
      );

      // Sort by priority (high > medium > low), then creation order
      const priorityOrder: Record<string, number> = { high: 0, medium: 1, low: 2 };
      const sorted = schedulable.sort((a, b) => {
        const aPrio = priorityOrder[a.priority] ?? 1;
        const bPrio = priorityOrder[b.priority] ?? 1;
        return aPrio - bPrio;
      });

      // Fair-share: cap each project to prevent monopolization
      const maxPerProject = Math.max(2, Math.ceil(available / 2));
      const perProject = new Map<string, number>();
      const toSchedule: TaskRecord[] = [];

      for (const task of sorted) {
        if (toSchedule.length >= available) break;
        const count = perProject.get(task.projectId) ?? 0;
        if (count >= maxPerProject) {
          this.log.debug(
            { taskId: task.id, projectId: task.projectId, maxPerProject },
            "Task skipped due to fair-share cap",
          );
          continue;
        }
        perProject.set(task.projectId, count + 1);
        toSchedule.push(task);
      }

      if (toSchedule.length > 0) {
        const fairShareSummary = Object.fromEntries(perProject);
        this.log.debug(
          {
            selectedCount: toSchedule.length,
            availableSlots: available,
            maxPerProject,
            perProject: fairShareSummary,
            selectedTaskIds: toSchedule.map((t) => t.id),
          },
          "Fair-share scheduling decision",
        );
      }

      for (const task of toSchedule) {
        try {
          const sessionId = await this.pool.assign(task.id, task.projectId);
          await this.store.updateTaskStatus(task.id, "assigned");

          await this.eventBus.emit("task.assigned", {
            taskId: task.id,
            agentSessionId: sessionId,
          });

          this.log.info(
            { taskId: task.id, sessionId, priority: task.priority },
            "Task assigned to agent",
          );
        } catch (err) {
          this.log.error({ err, taskId: task.id }, "Failed to assign task");
        }
      }
    } catch (err) {
      this.log.error({ err }, "Scheduler tick error");
    }
  }

  private async filterReady(tasks: TaskRecord[]): Promise<TaskRecord[]> {
    const ready: TaskRecord[] = [];

    for (const task of tasks) {
      if (task.deps.length === 0) {
        ready.push(task);
        continue;
      }

      let allResolved = true;
      for (const depId of task.deps) {
        const depStatus = await this.store!.getTaskStatus(depId);
        if (depStatus !== "done" && depStatus !== "verified") {
          this.log.debug(
            { taskId: task.id, blockedByDepId: depId, depStatus: depStatus ?? "not_found" },
            "Task blocked by unresolved dependency",
          );
          allResolved = false;
          break;
        }
      }

      if (allResolved) {
        ready.push(task);
      }
    }

    return ready;
  }
}
