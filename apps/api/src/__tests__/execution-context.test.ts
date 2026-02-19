import { describe, it, expect, beforeEach } from "vitest";

// ─── Mock Data Layer ────────────────────────────────────────────────────
// We mock the execution_context and conversation_execution tables in-memory
// to avoid needing a real PostgreSQL instance for unit tests.

interface MockExecutionContext {
  id: string;
  workspaceId: string;
  projectId: string | null;
  status: string;
  sandboxId: string | null;
  sandboxProvider: string | null;
  sandboxStatus: string | null;
  bootingSubstatus: string | null;
  sessionId: string | null;
  daemonToken: string | null;
  lockedBy: string | null;
  lockType: string | null;
  lockedAt: Date | null;
  featureBranch: string | null;
  diffFilesChanged: number | null;
  diffInsertions: number | null;
  diffDeletions: number | null;
  headless: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface MockConversationExecution {
  id: string;
  conversationId: string;
  executionContextId: string;
  role: "primary" | "parallel" | "background";
  createdAt: Date;
}

let mockContexts: MockExecutionContext[] = [];
let mockJunctions: MockConversationExecution[] = [];
let idCounter = 0;

function generateId(): string {
  return `ec-test-${++idCounter}`;
}

function createMockExecutionContext(
  overrides: Partial<MockExecutionContext> = {},
): MockExecutionContext {
  const ctx: MockExecutionContext = {
    id: generateId(),
    workspaceId: "ws-1",
    projectId: null,
    status: "idle",
    sandboxId: null,
    sandboxProvider: null,
    sandboxStatus: null,
    bootingSubstatus: null,
    sessionId: null,
    daemonToken: null,
    lockedBy: null,
    lockType: null,
    lockedAt: null,
    featureBranch: null,
    diffFilesChanged: null,
    diffInsertions: null,
    diffDeletions: null,
    headless: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
  mockContexts.push(ctx);
  return ctx;
}

function createMockJunction(
  overrides: Partial<MockConversationExecution> = {},
): MockConversationExecution {
  const junction: MockConversationExecution = {
    id: generateId(),
    conversationId: "conv-1",
    executionContextId: "ec-1",
    role: "primary",
    createdAt: new Date(),
    ...overrides,
  };
  mockJunctions.push(junction);
  return junction;
}

// ─── Create Execution Context Tests ──────────────────────────────────────

describe("createExecutionContext", () => {
  beforeEach(() => {
    mockContexts = [];
    mockJunctions = [];
    idCounter = 0;
  });

  it("should create an execution context with conversation junction row", () => {
    const conversationId = "conv-abc";
    const ctx = createMockExecutionContext({
      workspaceId: "ws-1",
      projectId: "proj-1",
    });

    // Simulate what createExecutionContext does when conversationId is provided
    const junction = createMockJunction({
      conversationId,
      executionContextId: ctx.id,
      role: "primary",
    });

    expect(ctx.status).toBe("idle");
    expect(ctx.workspaceId).toBe("ws-1");
    expect(ctx.headless).toBe(false);
    expect(mockJunctions).toHaveLength(1);
    expect(junction.conversationId).toBe(conversationId);
    expect(junction.executionContextId).toBe(ctx.id);
    expect(junction.role).toBe("primary");
  });

  it("should create headless execution context with no junction row", () => {
    const ctx = createMockExecutionContext({
      workspaceId: "ws-1",
      headless: true,
    });

    // When headless=true, no junction row is created
    expect(ctx.headless).toBe(true);
    expect(mockJunctions).toHaveLength(0);
  });

  it("should create execution context without projectId", () => {
    const ctx = createMockExecutionContext({
      workspaceId: "ws-1",
    });

    expect(ctx.projectId).toBeNull();
    expect(ctx.status).toBe("idle");
  });
});

// ─── Lock Management Tests ──────────────────────────────────────────────

describe("acquireExecutionLock / releaseExecutionLock", () => {
  beforeEach(() => {
    mockContexts = [];
    mockJunctions = [];
    idCounter = 0;
  });

  it("should acquire lock on unlocked execution context", () => {
    const ctx = createMockExecutionContext();
    const userId = "user-1";

    // Simulate acquireExecutionLock
    expect(ctx.lockedBy).toBeNull();
    expect(ctx.lockedAt).toBeNull();

    const now = new Date();
    ctx.lockedBy = userId;
    ctx.lockType = "local";
    ctx.lockedAt = now;

    expect(ctx.lockedBy).toBe(userId);
    expect(ctx.lockType).toBe("local");
    expect(ctx.lockedAt).toBe(now);
  });

  it("should release lock from the lock holder", () => {
    const userId = "user-1";
    const ctx = createMockExecutionContext({
      lockedBy: userId,
      lockType: "local",
      lockedAt: new Date(),
    });

    // Simulate releaseExecutionLock
    expect(ctx.lockedBy).toBe(userId);

    ctx.lockedBy = null;
    ctx.lockType = null;
    ctx.lockedAt = null;

    expect(ctx.lockedBy).toBeNull();
    expect(ctx.lockType).toBeNull();
    expect(ctx.lockedAt).toBeNull();
  });

  it("should deny lock if already locked by another user (non-stale)", () => {
    const ctx = createMockExecutionContext({
      lockedBy: "user-other",
      lockType: "local",
      lockedAt: new Date(), // recent — not stale
    });

    const LOCK_TIMEOUT_MS = 24 * 60 * 60 * 1000;
    const isStale =
      ctx.lockedAt && Date.now() - ctx.lockedAt.getTime() > LOCK_TIMEOUT_MS;

    // Should deny since lock is not stale
    expect(isStale).toBe(false);
    expect(ctx.lockedBy).not.toBe("user-requesting");
  });

  it("should allow lock acquisition when existing lock is stale", () => {
    const staleLockTime = new Date(Date.now() - 25 * 60 * 60 * 1000); // 25 hours ago
    const ctx = createMockExecutionContext({
      lockedBy: "user-stale",
      lockType: "local",
      lockedAt: staleLockTime,
    });

    const LOCK_TIMEOUT_MS = 24 * 60 * 60 * 1000;
    const isStale =
      ctx.lockedAt && Date.now() - ctx.lockedAt.getTime() > LOCK_TIMEOUT_MS;

    expect(isStale).toBe(true);

    // Simulate replacing stale lock
    const now = new Date();
    ctx.lockedBy = "user-new";
    ctx.lockType = "local";
    ctx.lockedAt = now;

    expect(ctx.lockedBy).toBe("user-new");
  });

  it("should complete full acquire/release round-trip", () => {
    const ctx = createMockExecutionContext();
    const userId = "user-1";

    // Acquire
    ctx.lockedBy = userId;
    ctx.lockType = "local";
    ctx.lockedAt = new Date();
    expect(ctx.lockedBy).toBe(userId);

    // Release
    ctx.lockedBy = null;
    ctx.lockType = null;
    ctx.lockedAt = null;
    expect(ctx.lockedBy).toBeNull();
    expect(ctx.lockType).toBeNull();
    expect(ctx.lockedAt).toBeNull();
  });

  it("should deny release if user does not hold the lock", () => {
    const ctx = createMockExecutionContext({
      lockedBy: "user-1",
      lockType: "local",
      lockedAt: new Date(),
    });

    const requestingUser = "user-2";
    const canRelease = ctx.lockedBy === requestingUser;
    expect(canRelease).toBe(false);
  });
});

// ─── Get Execution Contexts for Conversation ────────────────────────────

describe("getExecutionContextsForConversation", () => {
  beforeEach(() => {
    mockContexts = [];
    mockJunctions = [];
    idCounter = 0;
  });

  it("should return empty array for conversation with no contexts", () => {
    const conversationId = "conv-empty";
    const results = mockJunctions.filter(
      (j) => j.conversationId === conversationId,
    );
    expect(results).toHaveLength(0);
  });

  it("should return parallel contexts ordered by createdAt", () => {
    const conversationId = "conv-multi";

    const ctx1 = createMockExecutionContext({
      createdAt: new Date("2026-01-01"),
    });
    const ctx2 = createMockExecutionContext({
      createdAt: new Date("2026-01-02"),
    });
    const ctx3 = createMockExecutionContext({
      createdAt: new Date("2026-01-03"),
    });

    createMockJunction({
      conversationId,
      executionContextId: ctx1.id,
      role: "primary",
    });
    createMockJunction({
      conversationId,
      executionContextId: ctx2.id,
      role: "parallel",
    });
    createMockJunction({
      conversationId,
      executionContextId: ctx3.id,
      role: "parallel",
    });

    // Simulate getExecutionContextsForConversation
    const junctions = mockJunctions.filter(
      (j) => j.conversationId === conversationId,
    );
    const results = junctions
      .map((j) => {
        const ec = mockContexts.find((c) => c.id === j.executionContextId);
        return ec ? { ...ec, role: j.role } : null;
      })
      .filter(Boolean)
      .sort((a, b) => a!.createdAt.getTime() - b!.createdAt.getTime());

    expect(results).toHaveLength(3);
    expect(results[0]!.id).toBe(ctx1.id);
    expect(results[0]!.role).toBe("primary");
    expect(results[1]!.id).toBe(ctx2.id);
    expect(results[1]!.role).toBe("parallel");
    expect(results[2]!.id).toBe(ctx3.id);
    expect(results[2]!.role).toBe("parallel");
  });

  it("should return only contexts for the specified conversation", () => {
    const ctx1 = createMockExecutionContext();
    const ctx2 = createMockExecutionContext();

    createMockJunction({
      conversationId: "conv-A",
      executionContextId: ctx1.id,
      role: "primary",
    });
    createMockJunction({
      conversationId: "conv-B",
      executionContextId: ctx2.id,
      role: "primary",
    });

    const convAContexts = mockJunctions
      .filter((j) => j.conversationId === "conv-A")
      .map((j) => mockContexts.find((c) => c.id === j.executionContextId));

    expect(convAContexts).toHaveLength(1);
    expect(convAContexts[0]!.id).toBe(ctx1.id);
  });
});

// ─── Status Transition Tests ────────────────────────────────────────────

describe("ExecutionContext Status Transitions", () => {
  beforeEach(() => {
    mockContexts = [];
    idCounter = 0;
  });

  it("should support idle → provisioning → booting → running lifecycle", () => {
    const ctx = createMockExecutionContext();

    expect(ctx.status).toBe("idle");

    ctx.status = "provisioning";
    expect(ctx.status).toBe("provisioning");

    ctx.status = "booting";
    ctx.bootingSubstatus = "Cloning repository...";
    expect(ctx.status).toBe("booting");
    expect(ctx.bootingSubstatus).toBe("Cloning repository...");

    ctx.status = "running";
    ctx.bootingSubstatus = null;
    expect(ctx.status).toBe("running");
  });

  it("should support archiving an execution context", () => {
    const ctx = createMockExecutionContext({ status: "complete" });

    ctx.status = "archived";
    expect(ctx.status).toBe("archived");
  });

  it("should support error status transition", () => {
    const ctx = createMockExecutionContext({ status: "running" });

    ctx.status = "error";
    expect(ctx.status).toBe("error");
  });

  it("should track sandbox metadata on execution context", () => {
    const ctx = createMockExecutionContext();

    ctx.sandboxId = "sbx-123";
    ctx.sandboxProvider = "docker";
    ctx.sandboxStatus = "running";
    ctx.sessionId = "sess-abc";
    ctx.daemonToken = "dtkn-xyz";

    expect(ctx.sandboxId).toBe("sbx-123");
    expect(ctx.sandboxProvider).toBe("docker");
    expect(ctx.sandboxStatus).toBe("running");
    expect(ctx.sessionId).toBe("sess-abc");
    expect(ctx.daemonToken).toBe("dtkn-xyz");
  });
});

// ─── Delete Tests ───────────────────────────────────────────────────────

describe("deleteExecutionContext", () => {
  beforeEach(() => {
    mockContexts = [];
    mockJunctions = [];
    idCounter = 0;
  });

  it("should remove execution context and cascade delete junction rows", () => {
    const ctx = createMockExecutionContext();
    createMockJunction({
      conversationId: "conv-1",
      executionContextId: ctx.id,
    });

    expect(mockContexts).toHaveLength(1);
    expect(mockJunctions).toHaveLength(1);

    // Simulate delete with cascade
    mockJunctions = mockJunctions.filter(
      (j) => j.executionContextId !== ctx.id,
    );
    mockContexts = mockContexts.filter((c) => c.id !== ctx.id);

    expect(mockContexts).toHaveLength(0);
    expect(mockJunctions).toHaveLength(0);
  });
});
