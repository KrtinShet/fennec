/**
 * ApprovalService — manages approval gates for protected operations.
 *
 * Creates approval gates when changes touch protected file paths,
 * processes approvals/rejections, and emits events for downstream
 * notification and audit systems.
 */

import type {
  ApprovalGate,
  ApprovalStore,
  ApprovalType,
} from "../stores/approval-store.js";

// ── Lightweight dependency interfaces ────────────────────

export interface EventBusLike {
  on(event: string, handler: (data: Record<string, unknown>) => void): void;
  emit(event: string, data: Record<string, unknown>): Promise<void>;
}

export interface NotifierLike {
  send(notification: {
    type: string;
    title: string;
    body: string;
    metadata?: Record<string, unknown>;
  }): Promise<void>;
}

// ── Types ────────────────────────────────────────────────

export interface ApprovalRequest {
  projectId: string;
  taskId?: string;
  type: ApprovalType;
  title: string;
  description?: string;
  filePaths: string[];
  requestedBy: string;
  metadata?: Record<string, unknown>;
}

export interface GuardrailConfig {
  protectedPatterns: string[];
}

export interface PendingSummary {
  total: number;
  byType: Record<ApprovalType, number>;
}

export interface ApprovalServiceDeps {
  approvalStore: ApprovalStore;
  eventBus?: EventBusLike;
  notifier?: NotifierLike;
}

// ── ApprovalService ──────────────────────────────────────

export class ApprovalService {
  private readonly store: ApprovalStore;
  private readonly eventBus: EventBusLike | undefined;
  private readonly notifier: NotifierLike | undefined;

  constructor(deps: ApprovalServiceDeps) {
    this.store = deps.approvalStore;
    this.eventBus = deps.eventBus;
    this.notifier = deps.notifier;
  }

  /**
   * Create a new approval gate.
   *
   * Persists the gate, emits an event, and sends a notification.
   */
  async requestApproval(input: ApprovalRequest): Promise<ApprovalGate> {
    const gate = await this.store.create({
      projectId: input.projectId,
      taskId: input.taskId ?? null,
      type: input.type,
      status: "pending",
      title: input.title,
      description: input.description ?? null,
      filePaths: input.filePaths,
      requestedBy: input.requestedBy,
      metadata: input.metadata,
    });

    await this.eventBus?.emit("approval.requested", {
      approvalId: gate.id,
      type: gate.type,
      projectId: gate.projectId,
      taskId: gate.taskId ?? undefined,
      requestedBy: gate.requestedBy,
    });

    await this.notifier?.send({
      type: "approval_required",
      title: `Approval required: ${gate.title}`,
      body: gate.description ?? `An approval gate of type "${gate.type}" needs review.`,
      metadata: { approvalId: gate.id, type: gate.type },
    });

    return gate;
  }

  /**
   * Approve a pending gate.
   */
  async approve(
    id: string,
    reviewedBy: string,
    notes?: string,
  ): Promise<ApprovalGate | null> {
    const gate = await this.store.get(id);
    if (!gate || gate.status !== "pending") return null;

    const updated = await this.store.update(id, {
      status: "approved",
      reviewedBy,
      reviewNotes: notes ?? null,
    });

    if (updated) {
      await this.eventBus?.emit("approval.approved", {
        approvalId: id,
        type: updated.type,
        projectId: updated.projectId,
        taskId: updated.taskId ?? undefined,
        reviewedBy,
      });
    }

    return updated;
  }

  /**
   * Reject a pending gate.
   */
  async reject(
    id: string,
    reviewedBy: string,
    reason?: string,
  ): Promise<ApprovalGate | null> {
    const gate = await this.store.get(id);
    if (!gate || gate.status !== "pending") return null;

    const updated = await this.store.update(id, {
      status: "rejected",
      reviewedBy,
      reviewNotes: reason ?? null,
    });

    if (updated) {
      await this.eventBus?.emit("approval.rejected", {
        approvalId: id,
        type: updated.type,
        projectId: updated.projectId,
        taskId: updated.taskId ?? undefined,
        reviewedBy,
        reason: reason ?? undefined,
      });
    }

    return updated;
  }

  /**
   * Check if any of the given file paths match protected patterns.
   *
   * Uses simple glob matching (supports * and ** wildcards).
   */
  needsApproval(filePaths: string[], guardrails: GuardrailConfig): boolean {
    for (const filePath of filePaths) {
      for (const pattern of guardrails.protectedPatterns) {
        if (simpleGlobMatch(pattern, filePath)) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Get a summary of pending approvals, optionally filtered by project.
   */
  async getPendingSummary(projectId?: string): Promise<PendingSummary> {
    const byType = await this.store.countPending(projectId);
    const total = Object.values(byType).reduce((sum, count) => sum + count, 0);
    return { total, byType };
  }
}

// ── Glob matching ────────────────────────────────────────

/**
 * Simple glob matcher supporting * (single segment) and ** (multi-segment).
 *
 * Converts a glob pattern to a RegExp for matching.
 */
export function simpleGlobMatch(pattern: string, filePath: string): boolean {
  // Escape regex special chars except * and ?
  let regexStr = pattern
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    // ** matches any number of path segments
    .replace(/\*\*/g, "{{GLOBSTAR}}")
    // * matches anything except path separator
    .replace(/\*/g, "[^/]*")
    .replace(/{{GLOBSTAR}}/g, ".*");

  // Anchor the match
  const regex = new RegExp(`^${regexStr}$`);
  return regex.test(filePath);
}
