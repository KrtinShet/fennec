import type { EventBus, EventHandler } from "@fennec/core";
import pino from "pino";
import type { NotificationStoreRoutes } from "../routes/notifications.js";
import type { Logger } from "../logger.js";

export class NotificationService {
  private cleanups: Array<() => void> = [];
  private log: Logger;

  constructor(
    private store: NotificationStoreRoutes,
    private eventBus: EventBus,
    log?: Logger,
  ) {
    this.log = log ?? pino({ name: "notification-service", level: "info" });
  }

  start(): void {
    const onTaskStatusChanged: EventHandler<"task.status_changed"> = async (data) => {
      const to = data.to;
      if (to === "done") {
        this.log.debug({ taskId: data.taskId, from: data.from, to }, "Task completed — creating notification");
        const notification = await this.store.createNotification({
          type: "task_completed",
          title: `Task completed: ${data.taskId.slice(0, 8)}`,
          body: (data as Record<string, unknown>)["title"] as string | undefined,
          metadata: { taskId: data.taskId },
        });
        this.log.debug({ notificationId: notification.id, taskId: data.taskId }, "Task completion notification created");
        void this.eventBus.emit("notification.created", {
          id: notification.id,
          type: notification.type,
          title: notification.title,
        });
      } else if (to === "failed") {
        this.log.debug({ taskId: data.taskId, from: data.from, to }, "Task failed — creating notification");
        const notification = await this.store.createNotification({
          type: "task_failed",
          title: `Task failed: ${data.taskId.slice(0, 8)}`,
          body: (data as Record<string, unknown>)["title"] as string | undefined,
          metadata: { taskId: data.taskId },
        });
        this.log.debug({ notificationId: notification.id, taskId: data.taskId }, "Task failure notification created");
        void this.eventBus.emit("notification.created", {
          id: notification.id,
          type: notification.type,
          title: notification.title,
        });
      }
    };

    const onAgentSpawned: EventHandler<"agent.spawned"> = async (data) => {
      const sessionId = data.session?.sessionId ?? (data as Record<string, unknown>)["sessionId"] as string ?? "unknown";
      const taskId = data.session?.taskId ?? (data as Record<string, unknown>)["taskId"] as string;
      this.log.debug({ sessionId, taskId }, "Agent spawned — creating notification");
      const notification = await this.store.createNotification({
        type: "agent_spawned",
        title: `Agent spawned: ${sessionId.slice(0, 8)}`,
        metadata: { sessionId, taskId },
      });
      this.log.debug({ notificationId: notification.id, sessionId }, "Agent spawn notification created");
      void this.eventBus.emit("notification.created", {
        id: notification.id,
        type: notification.type,
        title: notification.title,
      });
    };

    const onAgentCompleted: EventHandler<"agent.completed"> = async (data) => {
      const sessionId = data.handle?.sessionId ?? (data as Record<string, unknown>)["sessionId"] as string ?? "unknown";
      this.log.debug({ sessionId, taskId: data.taskId }, "Agent completed — creating notification");
      const notification = await this.store.createNotification({
        type: "agent_completed",
        title: `Agent completed: ${sessionId.slice(0, 8)}`,
        metadata: { sessionId, taskId: data.taskId },
      });
      this.log.debug({ notificationId: notification.id, sessionId }, "Agent completion notification created");
      void this.eventBus.emit("notification.created", {
        id: notification.id,
        type: notification.type,
        title: notification.title,
      });
    };

    const onProposalApproved: EventHandler<"proposal.approved"> = async (data) => {
      this.log.debug({ proposalId: data.proposalId, title: data.title }, "Proposal approved — creating notification");
      const notification = await this.store.createNotification({
        type: "proposal_approved",
        title: `Proposal approved: ${data.title}`,
        metadata: { proposalId: data.proposalId },
      });
      this.log.debug({ notificationId: notification.id, proposalId: data.proposalId }, "Proposal approval notification created");
      void this.eventBus.emit("notification.created", {
        id: notification.id,
        type: notification.type,
        title: notification.title,
      });
    };

    const onProposalRejected: EventHandler<"proposal.rejected"> = async (data) => {
      this.log.debug({ proposalId: data.proposalId, title: data.title, reason: data.reason?.slice(0, 100) }, "Proposal rejected — creating notification");
      const notification = await this.store.createNotification({
        type: "proposal_rejected",
        title: `Proposal rejected: ${data.title}`,
        body: data.reason,
        metadata: { proposalId: data.proposalId },
      });
      this.log.debug({ notificationId: notification.id, proposalId: data.proposalId }, "Proposal rejection notification created");
      void this.eventBus.emit("notification.created", {
        id: notification.id,
        type: notification.type,
        title: notification.title,
      });
    };

    const onCiFailed: EventHandler<"ci.failed"> = async (data) => {
      this.log.info({ prId: data.pr.id, jobId: data.jobId }, "CI failed — creating notification");
      const notification = await this.store.createNotification({
        type: "ci_failed",
        title: `CI failed for PR #${String(data.pr.id)}`,
        metadata: { prId: data.pr.id, jobId: data.jobId },
      });
      this.log.debug({ notificationId: notification.id, prId: data.pr.id }, "CI failure notification created");
      void this.eventBus.emit("notification.created", {
        id: notification.id,
        type: notification.type,
        title: notification.title,
      });
    };

    const onPrCreated: EventHandler<"pr.created"> = async (data) => {
      this.log.info({ prId: data.pr.id, taskId: data.taskId }, "PR created — creating notification");
      const notification = await this.store.createNotification({
        type: "pr_created",
        title: `PR created: #${String(data.pr.id)}`,
        metadata: { prId: data.pr.id, taskId: data.taskId },
      });
      this.log.debug({ notificationId: notification.id, prId: data.pr.id }, "PR creation notification created");
      void this.eventBus.emit("notification.created", {
        id: notification.id,
        type: notification.type,
        title: notification.title,
      });
    };

    const onDecompositionCompleted: EventHandler<"decomposition.completed"> = async (data) => {
      this.log.info({ projectId: data.projectId, planId: data.planId, taskCount: data.taskCount }, "Decomposition completed — creating notification");
      const notification = await this.store.createNotification({
        type: "decomposition_ready",
        title: `Decomposition complete: ${String(data.taskCount)} tasks ready`,
        metadata: { projectId: data.projectId, planId: data.planId },
      });
      this.log.debug({ notificationId: notification.id, projectId: data.projectId }, "Decomposition notification created");
      void this.eventBus.emit("notification.created", {
        id: notification.id,
        type: notification.type,
        title: notification.title,
      });
    };

    this.log.info("Notification service started — subscribing to 8 event types");

    this.eventBus.on("task.status_changed", onTaskStatusChanged);
    this.eventBus.on("agent.spawned", onAgentSpawned);
    this.eventBus.on("agent.completed", onAgentCompleted);
    this.eventBus.on("proposal.approved", onProposalApproved);
    this.eventBus.on("proposal.rejected", onProposalRejected);
    this.eventBus.on("ci.failed", onCiFailed);
    this.eventBus.on("pr.created", onPrCreated);
    this.eventBus.on("decomposition.completed", onDecompositionCompleted);

    this.cleanups = [
      () => this.eventBus.off("task.status_changed", onTaskStatusChanged),
      () => this.eventBus.off("agent.spawned", onAgentSpawned),
      () => this.eventBus.off("agent.completed", onAgentCompleted),
      () => this.eventBus.off("proposal.approved", onProposalApproved),
      () => this.eventBus.off("proposal.rejected", onProposalRejected),
      () => this.eventBus.off("ci.failed", onCiFailed),
      () => this.eventBus.off("pr.created", onPrCreated),
      () => this.eventBus.off("decomposition.completed", onDecompositionCompleted),
    ];
  }

  stop(): void {
    this.log.info("Notification service stopping");
    for (const cleanup of this.cleanups) {
      cleanup();
    }
    this.cleanups = [];
  }
}
