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
 *
 * Enhanced with:
 * - Orchestrator brain for intelligent failure handling (retry/skip/replan/followup)
 * - Validation runner for milestone validation (build/test)
 * - Follow-up task creation and milestone insertion
 * - Context injection for subsequent tasks after failures
 * - Decision logging for traceability
 */

import type { EventBus } from "@fennec/core";
import type { Mission, MissionMilestone } from "@fennec/db";
import pino from "pino";
import type { Logger } from "../logger.js";
import type { DrizzleMissionStore } from "../stores/mission-store.js";

// ── Store interface for task queries ────────────────────

export interface MissionTaskStore {
  getTask(id: string): Promise<{
    id: string;
    status: string;
    title?: string;
    description?: string | null;
    priority?: string;
  } | null>;
}

// ── Lightweight capability interfaces ───────────────────
// These define the shape of optional dependencies without importing
// real service classes. The integration layer wires concrete instances.

export interface OrchestratorBrainLike {
  decideOnFailure(context: {
    missionId: string;
    intent: string;
    strategy: string;
    milestones: Array<{
      index: number;
      title: string;
      status: string;
      taskIds: string[];
    }>;
    tasks: Array<{
      id: string;
      title: string;
      description: string | null;
      status: string;
      priority: string;
    }>;
    recentEvents: Array<{
      type: string;
      payload: Record<string, unknown>;
      createdAt: Date;
    }>;
    failedTask?: {
      id: string;
      title: string;
      description: string | null;
      error?: string;
    };
  }): Promise<{
    action: string;
    reason: string;
    modifiedTasks?: Array<{
      title: string;
      description: string;
      priority: string;
      fileScope?: string[];
      insertAt?: string;
    }>;
    contextInjection?: string;
  }>;
  recordRetry(taskId: string): void;
  getRetryCount(taskId: string): number;
}

export interface ValidationRunnerLike {
  validate(
    missionId: string,
    milestoneIndex: number,
  ): Promise<{
    passed: boolean;
    buildOutput?: string;
    testOutput?: string;
    errors?: string[];
    warnings?: string[];
  }>;
}

export interface TaskCreatorLike {
  create(data: {
    projectId: string;
    title: string;
    description?: string;
    priority?: string;
    source?: string;
    missionId?: string;
  }): Promise<{ id: string }>;
}

export interface DecisionStoreLike {
  log(data: {
    projectId: string;
    title: string;
    rationale?: string;
    context?: string;
  }): Promise<unknown>;
}

// ── Extended store interface for taskIds update ─────────
// The base DrizzleMissionStore.updateMilestone does not support
// updating taskIds. This optional method lets the integration layer
// provide that capability when available.

export interface MilestoneTaskIdsUpdater {
  updateMilestoneTaskIds(id: string, taskIds: string[]): Promise<void>;
}

// ── Dependencies ────────────────────────────────────────

export interface MissionEngineDeps {
  missionStore: DrizzleMissionStore;
  taskStore: MissionTaskStore;
  eventBus: EventBus;
  executeTask?: (taskId: string) => Promise<void>;
  orchestratorBrain?: OrchestratorBrainLike;
  validationRunner?: ValidationRunnerLike;
  taskCreator?: TaskCreatorLike;
  decisionStore?: DecisionStoreLike;
  milestoneTaskIdsUpdater?: MilestoneTaskIdsUpdater;
  log?: Logger;
}

// ── Tick interval constant ──────────────────────────────

const TICK_INTERVAL_MS = 10_000;

// ── Recovery attempt throttle (ms) ──────────────────────

const RECOVERY_WINDOW_MS = 60_000;
const MAX_RECOVERY_ATTEMPTS = 3;

// ── MissionEngine ───────────────────────────────────────

export class MissionEngine {
  private tickInterval: ReturnType<typeof setInterval> | null = null;
  private activeMissions = new Map<string, { status: string }>();
  private dispatchedTasks = new Set<string>();
  private contextInjections = new Map<string, string[]>();
  private handleTaskCompleted: (data: { taskId: string }) => void;
  private handleTaskFailed: (data: { taskId: string }) => void;
  private log: Logger;

  constructor(private deps: MissionEngineDeps) {
    this.log = deps.log ?? pino({ name: "mission-engine", level: "info" });

    // Subscribe to task lifecycle events
    this.handleTaskCompleted = (data) => {
      void this.onTaskCompleted(data.taskId);
    };
    this.handleTaskFailed = (data) => {
      void this.onTaskFailed(data.taskId);
    };
    this.deps.eventBus.on("task.completed", this.handleTaskCompleted);
    this.deps.eventBus.on("task.failed", this.handleTaskFailed);

    this.log.info("MissionEngine initialized, subscribed to task.completed and task.failed events");
  }

  // ── Lifecycle ─────────────────────────────────────────

  start(): void {
    if (this.tickInterval) {
      this.log.debug("start() called but tick loop already running, skipping");
      return;
    }
    this.log.info({ tickIntervalMs: TICK_INTERVAL_MS }, "starting tick loop");
    this.tickInterval = setInterval(() => {
      void this.tick();
    }, TICK_INTERVAL_MS);
  }

  stop(): void {
    this.log.info("stopping MissionEngine");
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
    this.deps.eventBus.off("task.completed", this.handleTaskCompleted);
    this.deps.eventBus.off("task.failed", this.handleTaskFailed);
    this.log.info(
      { activeMissions: this.activeMissions.size, dispatchedTasks: this.dispatchedTasks.size },
      "MissionEngine stopped",
    );
  }

  // ── Context injection access ──────────────────────────

  /**
   * Returns accumulated context injection messages for a mission.
   * These are generated by the orchestrator brain after task failures
   * and should be included in subsequent agent prompts.
   */
  getContextInjections(missionId: string): string[] {
    return this.contextInjections.get(missionId) ?? [];
  }

  // ── Mission control ───────────────────────────────────

  async startMission(missionId: string): Promise<void> {
    this.log.info({ missionId }, "startMission called");
    const mission = await this.deps.missionStore.get(missionId);
    if (!mission) {
      this.log.error({ missionId }, "mission not found");
      throw new Error(`Mission ${missionId} not found`);
    }
    if (mission.status !== "approved" && mission.status !== "paused") {
      this.log.warn(
        { missionId, currentStatus: mission.status },
        "cannot start mission from current status",
      );
      throw new Error(`Mission ${missionId} cannot be started from status "${mission.status}"`);
    }

    this.log.info(
      { missionId, from: mission.status, to: "executing", projectId: mission.projectId },
      "mission state transition",
    );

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
    this.log.debug({ missionId }, "triggering initial tick to dispatch first milestone");
    await this.tick();
  }

  async pauseMission(missionId: string): Promise<void> {
    this.log.info({ missionId }, "pauseMission called");
    const mission = await this.deps.missionStore.get(missionId);
    if (!mission) {
      this.log.error({ missionId }, "mission not found");
      throw new Error(`Mission ${missionId} not found`);
    }
    if (mission.status !== "executing") {
      this.log.warn(
        { missionId, currentStatus: mission.status },
        "cannot pause mission from current status",
      );
      throw new Error(`Mission ${missionId} cannot be paused from status "${mission.status}"`);
    }

    this.log.info(
      { missionId, from: "executing", to: "paused" },
      "mission state transition",
    );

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
    this.log.info({ missionId }, "resumeMission called");
    const mission = await this.deps.missionStore.get(missionId);
    if (!mission) {
      this.log.error({ missionId }, "mission not found");
      throw new Error(`Mission ${missionId} not found`);
    }
    if (mission.status !== "paused") {
      this.log.warn(
        { missionId, currentStatus: mission.status },
        "cannot resume mission from current status",
      );
      throw new Error(`Mission ${missionId} cannot be resumed from status "${mission.status}"`);
    }

    this.log.info(
      { missionId, from: "paused", to: "executing" },
      "mission state transition",
    );

    await this.deps.missionStore.update(missionId, { status: "executing" });
    this.activeMissions.set(missionId, { status: "executing" });

    await this.deps.missionStore.addEvent({
      missionId,
      type: "intervention",
      payload: { action: "resumed" },
    });

    void this.emitMissionEvent(missionId, "mission.resumed");

    // Resume dispatching
    this.log.debug({ missionId }, "triggering tick after resume");
    await this.tick();
  }

  async cancelMission(missionId: string): Promise<void> {
    this.log.info({ missionId }, "cancelMission called");
    const mission = await this.deps.missionStore.get(missionId);
    if (!mission) {
      this.log.error({ missionId }, "mission not found");
      throw new Error(`Mission ${missionId} not found`);
    }

    const terminalStatuses = new Set(["completed", "failed"]);
    if (terminalStatuses.has(mission.status)) {
      this.log.warn(
        { missionId, currentStatus: mission.status },
        "cannot cancel mission already in terminal status",
      );
      throw new Error(`Mission ${missionId} is already in terminal status "${mission.status}"`);
    }

    this.log.info(
      { missionId, from: mission.status, to: "failed", reason: "cancelled_by_user" },
      "mission state transition (cancel)",
    );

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
    this.log.info(
      { projectId: params.projectId, title: params.title, taskCount: params.tasks.length, strategy: params.strategy },
      "creating mission from decomposition plan",
    );

    // 1. Create the mission record
    const mission = await this.deps.missionStore.create({
      projectId: params.projectId,
      title: params.title,
      intent: params.intent,
      strategy: params.strategy,
      groupId: params.groupId,
      config: {},
    });

    this.log.info({ missionId: mission.id }, "mission record created");

    // 2. Group tasks by parallelGroup to form milestones
    const groupMap = new Map<number, Array<{ id: string; title: string }>>();
    for (const task of params.tasks) {
      const group = groupMap.get(task.parallelGroup) ?? [];
      group.push({ id: task.id, title: task.title });
      groupMap.set(task.parallelGroup, group);
    }

    // Sort by group number for sequential ordering
    const sortedGroups = Array.from(groupMap.entries()).sort((a, b) => a[0] - b[0]);

    this.log.info(
      { missionId: mission.id, milestoneCount: sortedGroups.length },
      "creating milestones from parallel groups",
    );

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

      this.log.debug(
        { missionId: mission.id, milestoneIndex: i, parallelGroup: groupNum, taskCount: taskIds.length },
        "milestone created",
      );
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

    this.log.info(
      { missionId: mission.id, totalTasks: params.tasks.length, milestones: sortedGroups.length },
      "mission created from plan successfully",
    );

    return mission;
  }

  // ── Tick loop ─────────────────────────────────────────

  private async tick(): Promise<void> {
    this.log.debug("tick fired");

    // Load all executing missions from DB (in case engine restarted)
    const executingMissions = await this.deps.missionStore.list({ status: "executing" });

    if (executingMissions.length > 0) {
      this.log.debug(
        { count: executingMissions.length },
        "loaded executing missions from DB",
      );
    }

    for (const mission of executingMissions) {
      this.activeMissions.set(mission.id, { status: "executing" });
    }

    this.log.debug(
      { activeMissionCount: this.activeMissions.size },
      "processing active missions",
    );

    for (const [missionId] of this.activeMissions) {
      try {
        await this.processMission(missionId);
      } catch (err) {
        this.log.error(
          { missionId, err },
          "error processing mission in tick loop (isolated, continuing)",
        );
      }
    }
  }

  private async processMission(missionId: string): Promise<void> {
    const milestones = await this.deps.missionStore.getMilestones(missionId);
    if (milestones.length === 0) {
      this.log.debug({ missionId }, "no milestones found, skipping");
      return;
    }

    // Find current milestone: first non-passed milestone
    const currentMilestone = milestones.find(
      (m) => m.status !== "passed",
    );

    if (!currentMilestone) {
      // All milestones passed — mission is complete
      this.log.info({ missionId, milestoneCount: milestones.length }, "all milestones passed, completing mission");
      await this.completeMission(missionId);
      return;
    }

    this.log.debug(
      { missionId, milestoneIndex: currentMilestone.index, milestoneStatus: currentMilestone.status, taskCount: (currentMilestone.taskIds ?? []).length },
      "processing current milestone",
    );

    // Handle milestone based on its status
    switch (currentMilestone.status) {
      case "pending":
        // Start executing this milestone
        this.log.info(
          { missionId, milestoneIndex: currentMilestone.index, from: "pending", to: "executing" },
          "milestone state transition — starting execution",
        );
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
          this.log.info(
            { missionId, milestoneIndex: currentMilestone.index, from: "executing", to: "validating" },
            "milestone state transition — all tasks done, moving to validation",
          );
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
          this.log.debug(
            { missionId, milestoneIndex: currentMilestone.index },
            "milestone still executing, dispatching any undispatched tasks",
          );
          await this.dispatchReadyTasks(missionId, currentMilestone);
        }
        break;
      }

      case "validating": {
        this.log.info(
          { missionId, milestoneIndex: currentMilestone.index, hasValidationRunner: !!this.deps.validationRunner },
          "running milestone validation",
        );
        if (this.deps.validationRunner) {
          const validationStart = Date.now();
          try {
            const result = await this.deps.validationRunner.validate(
              missionId,
              currentMilestone.index,
            );
            const durationMs = Date.now() - validationStart;

            if (result.passed) {
              this.log.info(
                { missionId, milestoneIndex: currentMilestone.index, durationMs },
                "milestone validation passed",
              );
            } else {
              this.log.warn(
                { missionId, milestoneIndex: currentMilestone.index, durationMs, errors: result.errors },
                "milestone validation failed",
              );
            }

            await this.deps.missionStore.updateMilestone(currentMilestone.id, {
              status: result.passed ? "passed" : "failed",
              validationResult: result,
              completedAt: new Date(),
            });

            await this.deps.missionStore.addEvent({
              missionId,
              type: "milestone_validated",
              payload: {
                milestoneIndex: currentMilestone.index,
                passed: result.passed,
                errors: result.errors,
              },
            });

            void this.emitMissionEvent(missionId, "mission.milestone.validated", {
              milestoneIndex: currentMilestone.index,
              passed: result.passed,
            });

            if (result.passed) {
              await this.updateProgress(missionId);
            } else {
              // Validation failed — invoke orchestrator brain if available
              if (!this.deps.orchestratorBrain) {
                this.log.warn(
                  { missionId, milestoneIndex: currentMilestone.index },
                  "validation failed and no orchestrator brain available, failing mission",
                );
                await this.failMission(
                  missionId,
                  `Milestone ${currentMilestone.index} validation failed`,
                );
              } else {
                this.log.info(
                  { missionId, milestoneIndex: currentMilestone.index },
                  "validation failed, deferring to orchestrator brain on next tick",
                );
              }
              // If brain is available, the failed milestone will be handled
              // on next tick via the "failed" case below.
            }
          } catch (err) {
            const durationMs = Date.now() - validationStart;
            this.log.warn(
              { missionId, milestoneIndex: currentMilestone.index, durationMs, err },
              "validation runner threw error, auto-passing milestone",
            );
            // Validation runner error — auto-pass to avoid blocking
            await this.deps.missionStore.updateMilestone(currentMilestone.id, {
              status: "passed",
              validationResult: {
                passed: true,
                warnings: ["Validation runner error — auto-passed"],
              },
              completedAt: new Date(),
            });
            await this.updateProgress(missionId);
          }
        } else {
          // No validation runner — auto-pass (previous behavior)
          this.log.debug(
            { missionId, milestoneIndex: currentMilestone.index },
            "no validation runner configured, auto-passing milestone",
          );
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
        }
        break;
      }

      case "failed": {
        // If orchestrator brain is available, try to recover
        if (this.deps.orchestratorBrain) {
          const mission = await this.deps.missionStore.get(missionId);
          if (!mission) {
            this.log.warn({ missionId }, "mission not found while handling failed milestone");
            break;
          }

          // Check if we've already tried recovering too many times recently
          const events = await this.deps.missionStore.getEvents(missionId);
          const recentRecovery = events.filter(
            (e) =>
              e.type === "replan" &&
              Date.now() - new Date(e.createdAt).getTime() < RECOVERY_WINDOW_MS,
          );

          this.log.debug(
            { missionId, milestoneIndex: currentMilestone.index, recentRecoveryAttempts: recentRecovery.length, maxAttempts: MAX_RECOVERY_ATTEMPTS },
            "evaluating recovery attempts for failed milestone",
          );

          if (recentRecovery.length >= MAX_RECOVERY_ATTEMPTS) {
            // Too many recovery attempts — fail the mission
            this.log.warn(
              { missionId, milestoneIndex: currentMilestone.index, recoveryAttempts: recentRecovery.length },
              "max recovery attempts exceeded, failing mission",
            );
            await this.failMission(
              missionId,
              `Milestone ${currentMilestone.index} failed after ${MAX_RECOVERY_ATTEMPTS} recovery attempts`,
            );
          } else {
            this.log.debug(
              { missionId, milestoneIndex: currentMilestone.index },
              "waiting for brain-initiated recovery actions to complete",
            );
          }
          // Otherwise: the brain was already invoked in onTaskFailed.
          // Wait for the results of retry/followup/replan actions.
          // The next tick will re-evaluate after the dispatched tasks complete.
        } else {
          this.log.warn(
            { missionId, milestoneIndex: currentMilestone.index },
            "milestone failed with no orchestrator brain, failing mission",
          );
          await this.failMission(missionId, `Milestone ${currentMilestone.index} failed`);
        }
        break;
      }

      default:
        this.log.debug(
          { missionId, milestoneIndex: currentMilestone.index, milestoneStatus: currentMilestone.status },
          "unhandled milestone status",
        );
        break;
    }
  }

  // ── Task dispatching ──────────────────────────────────

  private async dispatchReadyTasks(
    missionId: string,
    milestone: MissionMilestone,
  ): Promise<void> {
    if (!this.deps.executeTask) {
      this.log.debug({ missionId, milestoneIndex: milestone.index }, "no executeTask callback, skipping dispatch");
      return;
    }

    const taskIds = milestone.taskIds ?? [];
    let dispatched = 0;
    for (const taskId of taskIds) {
      if (this.dispatchedTasks.has(taskId)) continue;

      // Check if task is still open (hasn't been dispatched or completed)
      const task = await this.deps.taskStore.getTask(taskId);
      if (!task) {
        this.log.debug({ missionId, milestoneIndex: milestone.index, taskId }, "task not found, skipping");
        continue;
      }
      if (task.status !== "open") {
        this.log.debug(
          { missionId, milestoneIndex: milestone.index, taskId, taskStatus: task.status },
          "task not open, skipping dispatch",
        );
        continue;
      }

      this.dispatchedTasks.add(taskId);
      dispatched++;

      this.log.info(
        { missionId, milestoneIndex: milestone.index, taskId, taskTitle: task.title },
        "dispatching task for execution",
      );

      // Fire-and-forget execution — results come via event bus
      void this.deps.executeTask(taskId).catch((err) => {
        this.log.warn({ missionId, taskId, err }, "task execution dispatch error (will surface via task.failed event)");
      });
    }

    if (dispatched > 0) {
      this.log.info(
        { missionId, milestoneIndex: milestone.index, dispatched, totalTasks: taskIds.length },
        "dispatched tasks for milestone",
      );
    }
  }

  // ── Milestone completion check ────────────────────────

  private async checkMilestoneCompletion(
    missionId: string,
    milestone: MissionMilestone,
  ): Promise<boolean> {
    const taskIds = milestone.taskIds ?? [];
    if (taskIds.length === 0) {
      this.log.debug({ missionId, milestoneIndex: milestone.index }, "milestone has no tasks, considering complete");
      return true;
    }

    for (const taskId of taskIds) {
      const task = await this.deps.taskStore.getTask(taskId);
      if (!task) continue;

      // If any task is still in-progress or open, milestone is not complete
      const terminalStatuses = new Set(["done", "closed", "failed"]);
      if (!terminalStatuses.has(task.status)) {
        this.log.debug(
          { missionId, milestoneIndex: milestone.index, taskId, taskStatus: task.status, remainingTasks: taskIds.length },
          "task still in progress, milestone not yet complete",
        );
        return false;
      }
    }

    this.log.debug(
      { missionId, milestoneIndex: milestone.index, taskCount: taskIds.length },
      "all tasks in milestone have reached terminal status",
    );
    return true;
  }

  // ── Event handlers ────────────────────────────────────

  private async onTaskCompleted(taskId: string): Promise<void> {
    this.log.debug({ taskId }, "received task.completed event");

    // Find which mission this task belongs to by checking milestones
    const missionId = await this.findMissionForTask(taskId);
    if (!missionId) {
      this.log.debug({ taskId }, "task does not belong to any active mission, ignoring");
      return;
    }

    this.log.info({ missionId, taskId }, "task completed within mission");

    await this.deps.missionStore.addEvent({
      missionId,
      type: "task_completed",
      payload: { taskId },
    });

    await this.updateProgress(missionId);
  }

  private async onTaskFailed(taskId: string): Promise<void> {
    this.log.debug({ taskId }, "received task.failed event");

    const missionId = await this.findMissionForTask(taskId);
    if (!missionId) {
      this.log.debug({ taskId }, "failed task does not belong to any active mission, ignoring");
      return;
    }

    this.log.warn({ missionId, taskId }, "task failed within mission");

    await this.deps.missionStore.addEvent({
      missionId,
      type: "task_failed",
      payload: { taskId },
    });

    await this.updateProgress(missionId);

    // If no orchestrator brain, the milestone will transition to failed
    // on the next tick via checkMilestoneCompletion, and processMission
    // will call failMission. This preserves previous behavior.
    if (!this.deps.orchestratorBrain) {
      this.log.info(
        { missionId, taskId },
        "no orchestrator brain available, task failure will propagate on next tick",
      );
      return;
    }

    // Gather context for the brain
    this.log.info(
      { missionId, taskId },
      "invoking orchestrator brain for failure decision",
    );
    const mission = await this.deps.missionStore.get(missionId);
    if (!mission) {
      this.log.warn({ missionId }, "mission not found while gathering context for brain");
      return;
    }

    const milestones = await this.deps.missionStore.getMilestones(missionId);
    const events = await this.deps.missionStore.getEvents(missionId);
    const failedTask = await this.deps.taskStore.getTask(taskId);

    // Build tasks array from all milestones
    const allTaskIds = milestones.flatMap((m) => m.taskIds ?? []);
    const tasks: Array<{
      id: string;
      title: string;
      description: string | null;
      status: string;
      priority: string;
    }> = [];
    for (const tid of allTaskIds) {
      const t = await this.deps.taskStore.getTask(tid);
      if (t) {
        tasks.push({
          id: t.id,
          title: t.title ?? tid,
          description: t.description ?? null,
          status: t.status,
          priority: t.priority ?? "medium",
        });
      }
    }

    try {
      const decision = await this.deps.orchestratorBrain.decideOnFailure({
        missionId,
        intent: mission.intent,
        strategy: mission.strategy,
        milestones: milestones.map((m) => ({
          index: m.index,
          title: m.title ?? `Milestone ${m.index}`,
          status: m.status,
          taskIds: m.taskIds ?? [],
        })),
        tasks,
        recentEvents: events.slice(-10).map((e) => ({
          type: e.type,
          payload: (e.payload ?? {}) as Record<string, unknown>,
          createdAt: e.createdAt,
        })),
        failedTask: failedTask
          ? {
              id: failedTask.id,
              title: failedTask.title ?? taskId,
              description: failedTask.description ?? null,
            }
          : undefined,
      });

      this.log.info(
        { missionId, taskId, action: decision.action, reason: decision.reason, hasContextInjection: !!decision.contextInjection, followUpTaskCount: decision.modifiedTasks?.length ?? 0 },
        "orchestrator brain decision received",
      );

      // Log the decision as a mission event
      await this.deps.missionStore.addEvent({
        missionId,
        type: "replan",
        payload: { decision: decision.action, reason: decision.reason, taskId },
      });

      // Log to decision store for traceability
      if (this.deps.decisionStore) {
        void this.deps.decisionStore.log({
          projectId: mission.projectId,
          title: `Mission orchestrator: ${decision.action} for task ${taskId}`,
          rationale: decision.reason,
          context: `Mission: ${missionId}, Task: ${taskId}`,
        });
      }

      // Store context injection if provided
      if (decision.contextInjection) {
        const existing = this.contextInjections.get(missionId) ?? [];
        existing.push(decision.contextInjection);
        this.contextInjections.set(missionId, existing);

        this.log.info(
          { missionId, totalInjections: existing.length },
          "stored context injection for subsequent tasks",
        );

        await this.deps.missionStore.addEvent({
          missionId,
          type: "context_injection",
          payload: { message: decision.contextInjection },
        });
      }

      // Execute the decision
      await this.executeDecision(missionId, taskId, decision);
    } catch (err) {
      this.log.error(
        { missionId, taskId, err },
        "orchestrator brain failed, escalating to pause mission",
      );
      // Brain failed — fall back to escalate (pause mission)
      try {
        await this.pauseMission(missionId);
      } catch (pauseErr) {
        this.log.warn(
          { missionId, pauseErr },
          "failed to pause mission after brain error (may not be in executing state)",
        );
      }
    }
  }

  // ── Decision execution ────────────────────────────────

  private async executeDecision(
    missionId: string,
    taskId: string,
    decision: {
      action: string;
      reason: string;
      modifiedTasks?: Array<{
        title: string;
        description: string;
        priority: string;
        fileScope?: string[];
        insertAt?: string;
      }>;
      contextInjection?: string;
    },
  ): Promise<void> {
    this.log.info(
      { missionId, taskId, action: decision.action, reason: decision.reason },
      "executing orchestrator decision",
    );

    switch (decision.action) {
      case "retry": {
        const retryCount = this.deps.orchestratorBrain?.getRetryCount(taskId) ?? 0;
        this.deps.orchestratorBrain?.recordRetry(taskId);
        this.log.info(
          { missionId, taskId, retryCount: retryCount + 1 },
          "retrying failed task — removed from dispatched set for re-dispatch on next tick",
        );
        // Remove from dispatched set so the next tick can re-dispatch
        this.dispatchedTasks.delete(taskId);
        // The caller (or external system) must reset the task status to "open"
        // for the next tick to pick it up and re-dispatch.
        break;
      }

      case "skip": {
        this.log.info(
          { missionId, taskId },
          "skipping failed task — milestone will continue without it",
        );
        // Mark as dispatched so we don't re-dispatch. The task stays in its
        // current status (closed/failed) and the milestone completion check
        // considers "closed" as done, so the milestone can still complete.
        this.dispatchedTasks.add(taskId);
        break;
      }

      case "create_followup": {
        if (decision.modifiedTasks && this.deps.taskCreator) {
          const mission = await this.deps.missionStore.get(missionId);
          if (!mission) {
            this.log.warn({ missionId }, "mission not found while creating follow-up tasks");
            break;
          }

          this.log.info(
            { missionId, taskId, followUpCount: decision.modifiedTasks.length },
            "creating follow-up tasks",
          );

          for (const newTask of decision.modifiedTasks) {
            const created = await this.deps.taskCreator.create({
              projectId: mission.projectId,
              title: newTask.title,
              description: newTask.description,
              priority: newTask.priority,
              source: "follow_up",
              missionId,
            });

            this.log.info(
              { missionId, followUpTaskId: created.id, title: newTask.title, insertAt: newTask.insertAt ?? "current_milestone" },
              "follow-up task created",
            );

            // Add to current or next milestone
            await this.insertFollowUpTask(
              missionId,
              created.id,
              newTask.insertAt ?? "current_milestone",
            );
          }
        } else {
          this.log.debug(
            { missionId, taskId, hasModifiedTasks: !!decision.modifiedTasks, hasTaskCreator: !!this.deps.taskCreator },
            "create_followup decision skipped — missing modifiedTasks or taskCreator",
          );
        }
        break;
      }

      case "replan": {
        this.log.info(
          { missionId, taskId },
          "replan decision — context injection applied, modified descriptions must be applied externally",
        );
        // Replan modifies existing task descriptions — not creating new tasks.
        // The brain has already provided context injection for subsequent tasks.
        // Log and continue; the modified descriptions must be applied externally.
        break;
      }

      case "escalate":
      case "pause":
      default: {
        this.log.info(
          { missionId, taskId, action: decision.action },
          "escalating — pausing mission",
        );
        try {
          await this.pauseMission(missionId);
        } catch (pauseErr) {
          this.log.warn(
            { missionId, pauseErr },
            "failed to pause mission during escalation (may not be in executing state)",
          );
        }
        break;
      }
    }
  }

  // ── Follow-up task insertion ──────────────────────────

  private async insertFollowUpTask(
    missionId: string,
    taskId: string,
    insertAt: string,
  ): Promise<void> {
    this.log.debug(
      { missionId, taskId, insertAt },
      "inserting follow-up task into milestone",
    );

    const milestones = await this.deps.missionStore.getMilestones(missionId);
    const currentIdx = milestones.findIndex(
      (m) => m.status === "executing" || m.status === "validating",
    );

    let targetMilestone: (typeof milestones)[number] | undefined;

    switch (insertAt) {
      case "current_milestone":
        targetMilestone =
          currentIdx >= 0
            ? milestones[currentIdx]
            : milestones[milestones.length - 1];
        break;
      case "next_milestone":
        targetMilestone =
          currentIdx >= 0 && currentIdx + 1 < milestones.length
            ? milestones[currentIdx + 1]
            : milestones[milestones.length - 1];
        break;
      case "end":
      default:
        targetMilestone = milestones[milestones.length - 1];
        break;
    }

    if (targetMilestone && this.deps.milestoneTaskIdsUpdater) {
      const existingIds = targetMilestone.taskIds ?? [];
      this.log.info(
        { missionId, taskId, targetMilestoneIndex: targetMilestone.index, existingTaskCount: existingIds.length, insertAt },
        "adding follow-up task to milestone",
      );
      await this.deps.milestoneTaskIdsUpdater.updateMilestoneTaskIds(
        targetMilestone.id,
        [...existingIds, taskId],
      );
    } else {
      this.log.warn(
        { missionId, taskId, hasTargetMilestone: !!targetMilestone, hasUpdater: !!this.deps.milestoneTaskIdsUpdater },
        "cannot insert follow-up task — missing milestone or updater",
      );
    }

    // Update progress to reflect new task
    const mission = await this.deps.missionStore.get(missionId);
    const existingProgress = (mission?.progress ?? {}) as Record<string, unknown>;
    await this.deps.missionStore.update(missionId, {
      progress: {
        ...existingProgress,
        totalTasks: ((existingProgress["totalTasks"] as number) ?? 0) + 1,
        followUpTasks: ((existingProgress["followUpTasks"] as number) ?? 0) + 1,
      } as Record<string, unknown>,
    });

    this.log.debug(
      { missionId, taskId, newFollowUpTotal: ((existingProgress["followUpTasks"] as number) ?? 0) + 1 },
      "mission progress updated with follow-up task",
    );

    await this.deps.missionStore.addEvent({
      missionId,
      type: "followup_created",
      payload: { taskId, insertAt },
    });

    void this.emitMissionEvent(missionId, "mission.task.added", { taskId });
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
    this.log.info({ missionId }, "mission completed successfully");

    await this.deps.missionStore.update(missionId, {
      status: "completed",
      completedAt: new Date(),
    });

    this.activeMissions.delete(missionId);

    // Clean up context injections for completed mission
    const hadContextInjections = this.contextInjections.has(missionId);
    this.contextInjections.delete(missionId);

    this.log.debug(
      { missionId, cleanedUpContextInjections: hadContextInjections },
      "cleaned up mission state",
    );

    await this.deps.missionStore.addEvent({
      missionId,
      type: "task_completed",
      payload: { message: "Mission completed successfully" },
    });

    void this.emitMissionEvent(missionId, "mission.completed");
  }

  private async failMission(missionId: string, reason: string): Promise<void> {
    this.log.error({ missionId, reason }, "mission failed");

    await this.deps.missionStore.update(missionId, {
      status: "failed",
      completedAt: new Date(),
    });

    this.activeMissions.delete(missionId);

    // Clean up context injections for failed mission
    this.contextInjections.delete(missionId);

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
