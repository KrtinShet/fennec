import type { EventBus, EventHandler } from "@fennec/core";
import type { NotificationStoreRoutes } from "../routes/notifications.js";

export class NotificationService {
  private cleanups: Array<() => void> = [];

  constructor(
    private store: NotificationStoreRoutes,
    private eventBus: EventBus,
  ) {}

  start(): void {
    const onTaskStatusChanged: EventHandler<"task.status_changed"> = async (data) => {
      const to = data.to;
      if (to === "done") {
        const notification = await this.store.createNotification({
          type: "task_completed",
          title: `Task completed: ${data.taskId.slice(0, 8)}`,
          body: (data as Record<string, unknown>)["title"] as string | undefined,
          metadata: { taskId: data.taskId },
        });
        void this.eventBus.emit("notification.created", {
          id: notification.id,
          type: notification.type,
          title: notification.title,
        });
      } else if (to === "failed") {
        const notification = await this.store.createNotification({
          type: "task_failed",
          title: `Task failed: ${data.taskId.slice(0, 8)}`,
          body: (data as Record<string, unknown>)["title"] as string | undefined,
          metadata: { taskId: data.taskId },
        });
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
      const notification = await this.store.createNotification({
        type: "agent_spawned",
        title: `Agent spawned: ${sessionId.slice(0, 8)}`,
        metadata: { sessionId, taskId },
      });
      void this.eventBus.emit("notification.created", {
        id: notification.id,
        type: notification.type,
        title: notification.title,
      });
    };

    const onAgentCompleted: EventHandler<"agent.completed"> = async (data) => {
      const sessionId = data.handle?.sessionId ?? (data as Record<string, unknown>)["sessionId"] as string ?? "unknown";
      const notification = await this.store.createNotification({
        type: "agent_completed",
        title: `Agent completed: ${sessionId.slice(0, 8)}`,
        metadata: { sessionId, taskId: data.taskId },
      });
      void this.eventBus.emit("notification.created", {
        id: notification.id,
        type: notification.type,
        title: notification.title,
      });
    };

    const onProposalApproved: EventHandler<"proposal.approved"> = async (data) => {
      const notification = await this.store.createNotification({
        type: "proposal_approved",
        title: `Proposal approved: ${data.title}`,
        metadata: { proposalId: data.proposalId },
      });
      void this.eventBus.emit("notification.created", {
        id: notification.id,
        type: notification.type,
        title: notification.title,
      });
    };

    const onProposalRejected: EventHandler<"proposal.rejected"> = async (data) => {
      const notification = await this.store.createNotification({
        type: "proposal_rejected",
        title: `Proposal rejected: ${data.title}`,
        body: data.reason,
        metadata: { proposalId: data.proposalId },
      });
      void this.eventBus.emit("notification.created", {
        id: notification.id,
        type: notification.type,
        title: notification.title,
      });
    };

    const onCiFailed: EventHandler<"ci.failed"> = async (data) => {
      const notification = await this.store.createNotification({
        type: "ci_failed",
        title: `CI failed for PR #${String(data.pr.id)}`,
        metadata: { prId: data.pr.id, jobId: data.jobId },
      });
      void this.eventBus.emit("notification.created", {
        id: notification.id,
        type: notification.type,
        title: notification.title,
      });
    };

    const onPrCreated: EventHandler<"pr.created"> = async (data) => {
      const notification = await this.store.createNotification({
        type: "pr_created",
        title: `PR created: #${String(data.pr.id)}`,
        metadata: { prId: data.pr.id, taskId: data.taskId },
      });
      void this.eventBus.emit("notification.created", {
        id: notification.id,
        type: notification.type,
        title: notification.title,
      });
    };

    const onDecompositionCompleted: EventHandler<"decomposition.completed"> = async (data) => {
      const notification = await this.store.createNotification({
        type: "decomposition_ready",
        title: `Decomposition complete: ${String(data.taskCount)} tasks ready`,
        metadata: { projectId: data.projectId, planId: data.planId },
      });
      void this.eventBus.emit("notification.created", {
        id: notification.id,
        type: notification.type,
        title: notification.title,
      });
    };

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
    for (const cleanup of this.cleanups) {
      cleanup();
    }
    this.cleanups = [];
  }
}
