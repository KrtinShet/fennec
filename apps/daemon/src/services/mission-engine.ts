/**
 * MissionEngine — orchestrates multi-milestone mission execution.
 *
 * Missions are composed of milestones (sequential), each containing tasks
 * (parallel within the milestone). The engine listens for task.completed
 * and task.failed events to drive state transitions, and a periodic tick
 * loop dispatches ready tasks and checks milestone completion.
 *
 * The engine does NOT directly spawn agents. It delegates to an injected
 * executeTask callback (wired to TaskExecutor by the integration layer).
 */

import type { EventBus } from "@fennec/core";
import type { Mission, MissionMilestone } from "@fennec/db";
import type { DrizzleMissionStore } from "../stores/mission-store.js";

// ── Store interface for task queries ────────────────────

export interface MissionTaskStore {
  getTask(id: string): Promise<{ id: string; status: string } | null>;
}

// ── Dependencies ────────────────────────────────────────

export interface MissionEngineDeps {
  missionStore: DrizzleMissionStore;
  taskStore: MissionTaskStore;
  eventBus: EventBus;
  executeTask?: (taskId: string) => Promise<void>;
}

// ── Tick interval constant ──────────────────────────────

const TICK_INTERVAL_MS = 10_000;

// ── MissionEngine ───────────────────────────────────────

export class MissionEngine {
  private tickInterval: ReturnType<typeof setInterval> | null = null;
  private activeMissions = new Map<string, { status: string }>();
  private dispatchedTasks = new Set<string>();

  constructor(private deps: MissionEngineDeps) {
    // Subscribe to task lifecycle events
    this.deps.eventBus.on("task.completed", (data) => {
      void this.onTaskCompleted(data.taskId);
    });
    this.deps.eventBus.on("task.failed", (data) => {
      void this.onTaskFailed(data.taskId);
    });
  }

  // ── Lifecycle ─────────────────────────────────────────

  start(): void {
    if (this.tickInterval) return;
    this.tickInterval = setInterval(() => {
      void this.tick();
    }, TICK_INTERVAL_MS);
  }

  stop(): void {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
  }

  // ── Mission control ───────────────────────────────────

  async startMission(missionId: string): Promise<void> {
    const mission = await this.deps.missionStore.get(missionId);
    if (!mission) {
      throw new Error(`Mission ${missionId} not found`);
    }
    if (mission.status !== "approved" && mission.status !== "paused") {
      throw new Error(`Mission ${missionId} cannot be started from status "${mission.status}"`);
    }

    await this.deps.missionStore.update(missionId, {
      status: "executing",
      startedAt: new Date(),
    });

    this.activeMissions.set(missionId, { status: "executing" });

    await this.deps.missionStore.addEvent({
      missionId,
      type: "task_started",
      payload: { message: "Mission execution started" },
    });

    await this.deps.eventBus.emit("task.status_changed", {
      taskId: missionId,
      from: mission.status,
      to: "executing",
    });

    // Emit mission-specific event via the event bus as a generic event pattern
    void this.emitMissionEvent(missionId, "mission.started");

    // Immediately dispatch the first milestone's tasks
    await this.tick();
  }

  async pauseMission(missionId: string): Promise<void> {
    const mission = await this.deps.missionStore.get(missionId);
    if (!mission) {
      throw new Error(`Mission ${missionId} not found`);
    }
    if (mission.status !== "executing") {
      throw new Error(`Mission ${missionId} cannot be paused from status "${mission.status}"`);
    }

    await this.deps.missionStore.update(missionId, { status: "paused" });
    this.activeMissions.delete(missionId);

    await this.deps.missionStore.addEvent({
      missionId,
      type: "intervention",
      payload: { action: "paused" },
    });

    void this.emitMissionEvent(missionId, "mission.paused");
  }

  async resumeMission(missionId: string): Promise<void> {
    const mission = await this.deps.missionStore.get(missionId);
    if (!mission) {
      throw new Error(`Mission ${missionId} not found`);
    }
    if (mission.status !== "paused") {
      throw new Error(`Mission ${missionId} cannot be resumed from status "${mission.status}"`);
    }

    await this.deps.missionStore.update(missionId, { status: "executing" });
    this.activeMissions.set(missionId, { status: "executing" });

    await this.deps.missionStore.addEvent({
      missionId,
      type: "intervention",
      payload: { action: "resumed" },
    });

    void this.emitMissionEvent(missionId, "mission.resumed");

    // Resume dispatching
    await this.tick();
  }

  async cancelMission(missionId: string): Promise<void> {
    const mission = await this.deps.missionStore.get(missionId);
    if (!mission) {
      throw new Error(`Mission ${missionId} not found`);
    }

    const terminalStatuses = new Set(["completed", "failed"]);
    if (terminalStatuses.has(mission.status)) {
      throw new Error(`Mission ${missionId} is already in terminal status "${mission.status}"`);
    }

    await this.deps.missionStore.update(missionId, {
      status: "failed",
      completedAt: new Date(),
    });
    this.activeMissions.delete(missionId);

    await this.deps.missionStore.addEvent({
      missionId,
      type: "intervention",
      payload: { action: "cancelled" },
    });

    void this.emitMissionEvent(missionId, "mission.failed", { reason: "Cancelled by user" });
  }

  // ── Create mission from decomposition plan ────────────

  async createFromPlan(params: {
    projectId: string;
    title: string;
    intent: string;
    strategy: string;
    groupId: string;
    tasks: Array<{ id: string; title: string; parallelGroup: number }>;
  }): Promise<Mission> {
    // 1. Create the mission record
    const mission = await this.deps.missionStore.create({
      projectId: params.projectId,
      title: params.title,
      intent: params.intent,
      strategy: params.strategy,
      groupId: params.groupId,
      config: {},
    });

    // 2. Group tasks by parallelGroup to form milestones
    const groupMap = new Map<number, Array<{ id: string; title: string }>>();
    for (const task of params.tasks) {
      const group = groupMap.get(task.parallelGroup) ?? [];
      group.push({ id: task.id, title: task.title });
      groupMap.set(task.parallelGroup, group);
    }

    // Sort by group number for sequential ordering
    const sortedGroups = Array.from(groupMap.entries()).sort((a, b) => a[0] - b[0]);

    // 3. Create milestones
    for (let i = 0; i < sortedGroups.length; i++) {
      const [groupNum, groupTasks] = sortedGroups[i]!;
      const taskIds = groupTasks.map((t) => t.id);
      const taskTitles = groupTasks.map((t) => t.title).join(", ");

      await this.deps.missionStore.addMilestone({
        missionId: mission.id,
        index: i,
        title: `Milestone ${i + 1} (group ${groupNum}): ${taskTitles}`,
        taskIds,
      });
    }

    // 4. Update mission progress
    await this.deps.missionStore.update(mission.id, {
      progress: {
        totalTasks: params.tasks.length,
        completedTasks: 0,
        failedTasks: 0,
        currentMilestone: 0,
        originalTasks: params.tasks.length,
        followUpTasks: 0,
      },
    });

    return mission;
  }

  // ── Tick loop ─────────────────────────────────────────

  private async tick(): Promise<void> {
    // Load all executing missions from DB (in case engine restarted)
    const executingMissions = await this.deps.missionStore.list({ status: "executing" });

    for (const mission of executingMissions) {
      this.activeMissions.set(mission.id, { status: "executing" });
    }

    for (const [missionId] of this.activeMissions) {
      try {
        await this.processMission(missionId);
      } catch (_err) {
        // Error isolation: one mission failing does not stop others
      }
    }
  }

  private async processMission(missionId: string): Promise<void> {
    const milestones = await this.deps.missionStore.getMilestones(missionId);
    if (milestones.length === 0) return;

    // Find current milestone: first non-passed milestone
    const currentMilestone = milestones.find(
      (m) => m.status !== "passed",
    );

    if (!currentMilestone) {
      // All milestones passed — mission is complete
      await this.completeMission(missionId);
      return;
    }

    // Handle milestone based on its status
    switch (currentMilestone.status) {
      case "pending":
        // Start executing this milestone
        await this.deps.missionStore.updateMilestone(currentMilestone.id, {
          status: "executing",
          startedAt: new Date(),
        });
        await this.dispatchReadyTasks(missionId, currentMilestone);
        break;

      case "executing": {
        // Check if all tasks are complete
        const allDone = await this.checkMilestoneCompletion(missionId, currentMilestone);
        if (allDone) {
          // Transition to validating
          await this.deps.missionStore.updateMilestone(currentMilestone.id, {
            status: "validating",
          });

          await this.deps.missionStore.addEvent({
            missionId,
            type: "milestone_reached",
            payload: { milestoneIndex: currentMilestone.index },
          });

          void this.emitMissionEvent(missionId, "mission.milestone.reached", {
            milestoneIndex: currentMilestone.index,
          });
        } else {
          // Dispatch any tasks that haven't been dispatched yet
          await this.dispatchReadyTasks(missionId, currentMilestone);
        }
        break;
      }

      case "validating":
        // For now, auto-pass validation (future: run build/test here)
        await this.deps.missionStore.updateMilestone(currentMilestone.id, {
          status: "passed",
          validationResult: { passed: true },
          completedAt: new Date(),
        });

        await this.deps.missionStore.addEvent({
          missionId,
          type: "milestone_validated",
          payload: { milestoneIndex: currentMilestone.index, passed: true },
        });

        void this.emitMissionEvent(missionId, "mission.milestone.validated", {
          milestoneIndex: currentMilestone.index,
          passed: true,
        });

        // Update progress to track current milestone
        await this.updateProgress(missionId);
        break;

      case "failed":
        // Milestone failed — fail the mission
        await this.failMission(missionId, `Milestone ${currentMilestone.index} failed`);
        break;

      default:
        break;
    }
  }

  // ── Task dispatching ──────────────────────────────────

  private async dispatchReadyTasks(
    _missionId: string,
    milestone: MissionMilestone,
  ): Promise<void> {
    if (!this.deps.executeTask) return;

    const taskIds = milestone.taskIds ?? [];
    for (const taskId of taskIds) {
      if (this.dispatchedTasks.has(taskId)) continue;

      // Check if task is still open (hasn't been dispatched or completed)
      const task = await this.deps.taskStore.getTask(taskId);
      if (!task) continue;
      if (task.status !== "open") continue;

      this.dispatchedTasks.add(taskId);

      // Fire-and-forget execution — results come via event bus
      void this.deps.executeTask(taskId).catch(() => {
        // Errors emitted via EventBus as task.failed
      });
    }
  }

  // ── Milestone completion check ────────────────────────

  private async checkMilestoneCompletion(
    _missionId: string,
    milestone: MissionMilestone,
  ): Promise<boolean> {
    const taskIds = milestone.taskIds ?? [];
    if (taskIds.length === 0) return true;

    for (const taskId of taskIds) {
      const task = await this.deps.taskStore.getTask(taskId);
      if (!task) continue;

      // If any task is still in-progress or open, milestone is not complete
      const doneStatuses = new Set(["done", "closed"]);
      const failedStatuses = new Set(["closed"]); // task marked as failed via "closed"
      if (!doneStatuses.has(task.status) && !failedStatuses.has(task.status)) {
        return false;
      }
    }

    return true;
  }

  // ── Event handlers ────────────────────────────────────

  private async onTaskCompleted(taskId: string): Promise<void> {
    // Find which mission this task belongs to by checking milestones
    const missionId = await this.findMissionForTask(taskId);
    if (!missionId) return;

    await this.deps.missionStore.addEvent({
      missionId,
      type: "task_completed",
      payload: { taskId },
    });

    await this.updateProgress(missionId);
  }

  private async onTaskFailed(taskId: string): Promise<void> {
    const missionId = await this.findMissionForTask(taskId);
    if (!missionId) return;

    await this.deps.missionStore.addEvent({
      missionId,
      type: "task_failed",
      payload: { taskId },
    });

    await this.updateProgress(missionId);
  }

  // ── Helpers ───────────────────────────────────────────

  private async findMissionForTask(taskId: string): Promise<string | null> {
    // Check active missions first for efficiency
    for (const [missionId] of this.activeMissions) {
      const milestones = await this.deps.missionStore.getMilestones(missionId);
      for (const milestone of milestones) {
        const taskIds = milestone.taskIds ?? [];
        if (taskIds.includes(taskId)) {
          return missionId;
        }
      }
    }
    return null;
  }

  private async updateProgress(missionId: string): Promise<void> {
    const milestones = await this.deps.missionStore.getMilestones(missionId);

    let totalTasks = 0;
    let completedTasks = 0;
    let failedTasks = 0;
    let currentMilestone = 0;

    for (const milestone of milestones) {
      const taskIds = milestone.taskIds ?? [];
      totalTasks += taskIds.length;

      for (const taskId of taskIds) {
        const task = await this.deps.taskStore.getTask(taskId);
        if (!task) continue;
        if (task.status === "done") completedTasks++;
        if (task.status === "closed") failedTasks++;
      }

      if (milestone.status === "passed") {
        currentMilestone = milestone.index + 1;
      }
    }

    const mission = await this.deps.missionStore.get(missionId);
    const existingProgress = (mission?.progress ?? {}) as Record<string, unknown>;

    await this.deps.missionStore.update(missionId, {
      progress: {
        totalTasks,
        completedTasks,
        failedTasks,
        currentMilestone,
        originalTasks: (existingProgress["originalTasks"] as number) ?? totalTasks,
        followUpTasks: (existingProgress["followUpTasks"] as number) ?? 0,
      },
    });
  }

  private async completeMission(missionId: string): Promise<void> {
    await this.deps.missionStore.update(missionId, {
      status: "completed",
      completedAt: new Date(),
    });

    this.activeMissions.delete(missionId);

    await this.deps.missionStore.addEvent({
      missionId,
      type: "task_completed",
      payload: { message: "Mission completed successfully" },
    });

    void this.emitMissionEvent(missionId, "mission.completed");
  }

  private async failMission(missionId: string, reason: string): Promise<void> {
    await this.deps.missionStore.update(missionId, {
      status: "failed",
      completedAt: new Date(),
    });

    this.activeMissions.delete(missionId);

    await this.deps.missionStore.addEvent({
      missionId,
      type: "error",
      payload: { reason },
    });

    void this.emitMissionEvent(missionId, "mission.failed", { reason });
  }

  /**
   * Emit mission-specific events. Since the EventBus has a fixed EventMap,
   * we piggyback on existing event types or emit as generic events via the
   * mission event store. The main signaling channel for mission state
   * transitions is the missionEvents table + WebSocket broadcasting.
   */
  private async emitMissionEvent(
    missionId: string,
    _eventType: string,
    _extra?: Record<string, unknown>,
  ): Promise<void> {
    // Mission events are stored in the missionEvents table (already done by callers).
    // The WebSocket /ws/events stream will pick up EventBus events. Since mission.*
    // events are not in the core EventMap, we use the wildcard pattern:
    // listeners subscribed to "*" on the EventBus will see task.status_changed events
    // emitted during mission transitions.
    //
    // In the future, the EventMap can be extended with mission.* events.
    // For now, the REST API + missionEvents table is the primary query path.
    void missionId; // intentional — event already persisted by caller
  }
}
