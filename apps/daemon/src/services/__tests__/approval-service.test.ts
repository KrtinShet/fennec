import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  ApprovalService,
  simpleGlobMatch,
  type EventBusLike,
  type NotifierLike,
  type ApprovalRequest,
} from "../approval-service.js";
import type { ApprovalGate, ApprovalStore, ApprovalType } from "../../stores/approval-store.js";

// ── Mock helpers ─────────────────────────────────────────

function makeApprovalStore(): ApprovalStore {
  const gates = new Map<string, ApprovalGate>();
  let counter = 0;

  return {
    create: vi.fn(async (data) => {
      const id = `gate-${++counter}`;
      const now = new Date().toISOString();
      const gate: ApprovalGate = {
        id,
        projectId: data.projectId,
        taskId: data.taskId ?? null,
        type: data.type,
        status: data.status,
        title: data.title,
        description: data.description ?? null,
        filePaths: data.filePaths,
        requestedBy: data.requestedBy,
        reviewedBy: null,
        reviewNotes: null,
        metadata: data.metadata ?? {},
        createdAt: now,
        updatedAt: now,
      };
      gates.set(id, gate);
      return gate;
    }),
    get: vi.fn(async (id: string) => gates.get(id) ?? null),
    update: vi.fn(async (id: string, data) => {
      const existing = gates.get(id);
      if (!existing) return null;
      const updated = { ...existing, ...data, updatedAt: new Date().toISOString() };
      gates.set(id, updated);
      return updated;
    }),
    list: vi.fn(async () => Array.from(gates.values())),
    countPending: vi.fn(async () => ({
      file_change: 2,
      deployment: 1,
      cost: 0,
      security: 0,
      custom: 0,
    })),
  };
}

function makeEventBus(): EventBusLike {
  return {
    on: vi.fn(),
    emit: vi.fn(async () => {}),
  };
}

function makeNotifier(): NotifierLike {
  return {
    send: vi.fn(async () => {}),
  };
}

function makeApprovalRequest(overrides?: Partial<ApprovalRequest>): ApprovalRequest {
  return {
    projectId: "proj-1",
    type: "file_change",
    title: "Review config change",
    description: "Modifying production config",
    filePaths: ["config/production.yml"],
    requestedBy: "agent-1",
    ...overrides,
  };
}

// ── Tests ────────────────────────────────────────────────

describe("ApprovalService", () => {
  let store: ApprovalStore;
  let eventBus: EventBusLike;
  let notifier: NotifierLike;
  let service: ApprovalService;

  beforeEach(() => {
    store = makeApprovalStore();
    eventBus = makeEventBus();
    notifier = makeNotifier();
    service = new ApprovalService({
      approvalStore: store,
      eventBus,
      notifier,
    });
  });

  // ── Request approval ─────────────────────────────────

  describe("requestApproval", () => {
    it("creates a pending approval gate", async () => {
      const gate = await service.requestApproval(makeApprovalRequest());
      expect(gate.id).toBeTruthy();
      expect(gate.status).toBe("pending");
      expect(gate.type).toBe("file_change");
      expect(store.create).toHaveBeenCalledOnce();
    });

    it("emits approval.requested event", async () => {
      await service.requestApproval(makeApprovalRequest());
      expect(eventBus.emit).toHaveBeenCalledWith(
        "approval.requested",
        expect.objectContaining({
          type: "file_change",
          projectId: "proj-1",
          requestedBy: "agent-1",
        }),
      );
    });

    it("sends notification", async () => {
      await service.requestApproval(makeApprovalRequest());
      expect(notifier.send).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "approval_required",
          title: expect.stringContaining("Review config change"),
        }),
      );
    });
  });

  // ── Approve flow ─────────────────────────────────────

  describe("approve", () => {
    it("approves a pending gate", async () => {
      const gate = await service.requestApproval(makeApprovalRequest());
      const approved = await service.approve(gate.id, "reviewer-1", "Looks good");
      expect(approved).not.toBeNull();
      expect(approved!.status).toBe("approved");
      expect(approved!.reviewedBy).toBe("reviewer-1");
      expect(approved!.reviewNotes).toBe("Looks good");
    });

    it("emits approval.approved event", async () => {
      const gate = await service.requestApproval(makeApprovalRequest());
      await service.approve(gate.id, "reviewer-1");
      expect(eventBus.emit).toHaveBeenCalledWith(
        "approval.approved",
        expect.objectContaining({
          approvalId: gate.id,
          reviewedBy: "reviewer-1",
        }),
      );
    });

    it("returns null for non-existent gate", async () => {
      const result = await service.approve("nonexistent", "reviewer-1");
      expect(result).toBeNull();
    });

    it("returns null for already-approved gate", async () => {
      const gate = await service.requestApproval(makeApprovalRequest());
      await service.approve(gate.id, "reviewer-1");
      const second = await service.approve(gate.id, "reviewer-2");
      expect(second).toBeNull();
    });
  });

  // ── Reject flow ──────────────────────────────────────

  describe("reject", () => {
    it("rejects a pending gate", async () => {
      const gate = await service.requestApproval(makeApprovalRequest());
      const rejected = await service.reject(gate.id, "reviewer-1", "Not safe");
      expect(rejected).not.toBeNull();
      expect(rejected!.status).toBe("rejected");
      expect(rejected!.reviewedBy).toBe("reviewer-1");
      expect(rejected!.reviewNotes).toBe("Not safe");
    });

    it("emits approval.rejected event with reason", async () => {
      const gate = await service.requestApproval(makeApprovalRequest());
      await service.reject(gate.id, "reviewer-1", "Too risky");
      expect(eventBus.emit).toHaveBeenCalledWith(
        "approval.rejected",
        expect.objectContaining({
          approvalId: gate.id,
          reviewedBy: "reviewer-1",
          reason: "Too risky",
        }),
      );
    });

    it("returns null for already-rejected gate", async () => {
      const gate = await service.requestApproval(makeApprovalRequest());
      await service.reject(gate.id, "reviewer-1", "No");
      const second = await service.reject(gate.id, "reviewer-2", "Also no");
      expect(second).toBeNull();
    });
  });

  // ── needsApproval glob matching ──────────────────────

  describe("needsApproval", () => {
    it("matches exact file paths", () => {
      const result = service.needsApproval(
        ["config/production.yml"],
        { protectedPatterns: ["config/production.yml"] },
      );
      expect(result).toBe(true);
    });

    it("matches wildcard patterns", () => {
      const result = service.needsApproval(
        ["src/migrations/001_init.sql"],
        { protectedPatterns: ["src/migrations/*.sql"] },
      );
      expect(result).toBe(true);
    });

    it("matches double-star patterns", () => {
      const result = service.needsApproval(
        ["packages/core/src/secrets/keys.ts"],
        { protectedPatterns: ["**/secrets/**"] },
      );
      expect(result).toBe(true);
    });

    it("returns false when no patterns match", () => {
      const result = service.needsApproval(
        ["src/utils/helpers.ts"],
        { protectedPatterns: ["config/**", "*.env"] },
      );
      expect(result).toBe(false);
    });

    it("returns false for empty file paths", () => {
      const result = service.needsApproval(
        [],
        { protectedPatterns: ["**/*"] },
      );
      expect(result).toBe(false);
    });
  });

  // ── Pending summary ──────────────────────────────────

  describe("getPendingSummary", () => {
    it("returns aggregated pending counts by type", async () => {
      const summary = await service.getPendingSummary("proj-1");
      expect(summary.total).toBe(3);
      expect(summary.byType.file_change).toBe(2);
      expect(summary.byType.deployment).toBe(1);
      expect(summary.byType.cost).toBe(0);
    });
  });
});

// ── simpleGlobMatch unit tests ───────────────────────────

describe("simpleGlobMatch", () => {
  it("matches exact paths", () => {
    expect(simpleGlobMatch("foo/bar.ts", "foo/bar.ts")).toBe(true);
  });

  it("does not match different paths", () => {
    expect(simpleGlobMatch("foo/bar.ts", "foo/baz.ts")).toBe(false);
  });

  it("matches single-star wildcard", () => {
    expect(simpleGlobMatch("src/*.ts", "src/index.ts")).toBe(true);
    expect(simpleGlobMatch("src/*.ts", "src/nested/index.ts")).toBe(false);
  });

  it("matches double-star wildcard", () => {
    expect(simpleGlobMatch("src/**/*.ts", "src/a/b/c.ts")).toBe(true);
    expect(simpleGlobMatch("**/test.ts", "deeply/nested/test.ts")).toBe(true);
  });

  it("escapes regex special characters in patterns", () => {
    expect(simpleGlobMatch("file.test.ts", "file.test.ts")).toBe(true);
    expect(simpleGlobMatch("file.test.ts", "fileXtestXts")).toBe(false);
  });
});
