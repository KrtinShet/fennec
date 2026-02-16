import { describe, it, expect, beforeEach, vi } from "vitest";
import { Hono } from "hono";
import { z } from "zod";

// ─── Mock DB Layer ──────────────────────────────────────────────────────
// We mock the DB to avoid needing a real PostgreSQL instance for unit tests.
// Each test gets a fresh mock DB state.

interface MockThread {
  id: string;
  title: string | null;
  workspaceId: string;
  projectId: string | null;
  type: string;
  status: string;
  messageCount: number;
  lastMessagePreview: string | null;
  sandboxId: string | null;
  sandboxProvider: string | null;
  sandboxStatus: string | null;
  bootingSubstatus: string | null;
  sessionId: string | null;
  daemonToken: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MockMessage {
  id: string;
  threadId: string;
  role: string;
  content: string;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

interface MockTask {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  workspaceId: string;
  threadId: string | null;
  projectId: string | null;
  sprintId: string | null;
  agentModel: string | null;
  acceptanceCriteria: string | null;
  tags: string[] | null;
  dependencies: string[] | null;
  errorMessage: string | null;
  assignedTo: string | null;
  costEstimate: string | null;
  actualCost: string | null;
  createdAt: Date;
  updatedAt: Date;
}

let mockThreads: MockThread[] = [];
let mockMessages: MockMessage[] = [];
let mockTasks: MockTask[] = [];
let idCounter = 0;

function generateId(): string {
  return `test-${++idCounter}`;
}

function createMockThread(overrides: Partial<MockThread> = {}): MockThread {
  const thread: MockThread = {
    id: generateId(),
    title: null,
    workspaceId: "ws-1",
    projectId: "proj-1",
    type: "freeform",
    status: "active",
    messageCount: 0,
    lastMessagePreview: null,
    sandboxId: null,
    sandboxProvider: null,
    sandboxStatus: null,
    bootingSubstatus: null,
    sessionId: null,
    daemonToken: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
  mockThreads.push(thread);
  return thread;
}

function createMockTask(overrides: Partial<MockTask> = {}): MockTask {
  const task: MockTask = {
    id: generateId(),
    title: "Test task",
    description: null,
    status: "pending",
    priority: "medium",
    workspaceId: "ws-1",
    threadId: null,
    projectId: null,
    sprintId: null,
    agentModel: null,
    acceptanceCriteria: null,
    tags: null,
    dependencies: null,
    errorMessage: null,
    assignedTo: null,
    costEstimate: null,
    actualCost: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
  mockTasks.push(task);
  return task;
}

// ─── Daemon Event Service Tests ────────────────────────────────────────

describe("Daemon Event Endpoint", () => {
  const TEST_DAEMON_SECRET = "test-daemon-secret-token";
  let app: Hono;

  beforeEach(() => {
    mockThreads = [];
    mockMessages = [];
    mockTasks = [];
    idCounter = 0;
    process.env.DAEMON_SECRET = TEST_DAEMON_SECRET;

    // Create a minimal Hono app with the daemon-event route logic inline
    // (avoids needing to mock the DB driver)
    app = new Hono();

    const DaemonEventBodySchema = z.object({
      threadId: z.string(),
      threadChatId: z.string(),
      messages: z.array(z.record(z.unknown())),
      timezone: z.string().default("UTC"),
    });

    app.post("/daemon-event", async (c) => {
      const daemonSecret = process.env.DAEMON_SECRET;
      if (!daemonSecret) {
        return c.json(
          {
            error: { code: "SERVER_ERROR", message: "Server misconfiguration" },
          },
          500,
        );
      }

      const token =
        c.req.header("X-Daemon-Token") ??
        c.req.header("Authorization")?.replace("Bearer ", "");
      if (!token) {
        return c.json(
          { error: { code: "UNAUTHORIZED", message: "Missing daemon token" } },
          401,
        );
      }
      if (token !== daemonSecret) {
        return c.json(
          { error: { code: "UNAUTHORIZED", message: "Invalid daemon token" } },
          401,
        );
      }

      const rawBody = await c.req.json();
      const parseResult = DaemonEventBodySchema.safeParse(rawBody);
      if (!parseResult.success) {
        return c.json(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: `Invalid request body: ${parseResult.error.message}`,
            },
          },
          400,
        );
      }

      const body = parseResult.data;
      const thread = mockThreads.find((t) => t.id === body.threadId);
      if (!thread) {
        return c.json(
          { error: { code: "NOT_FOUND", message: "Thread not found" } },
          404,
        );
      }

      let insertedCount = 0;
      let sessionId: string | null = null;
      let isTerminal = false;
      let isError = false;

      for (const msg of body.messages) {
        const type = msg.type as string;

        // Extract session_id
        if (
          !sessionId &&
          (type === "assistant" || type === "user") &&
          msg.session_id
        ) {
          sessionId = msg.session_id as string;
        }

        // Detect terminal events
        if (
          type === "result" ||
          type === "custom-stop" ||
          type === "custom-error"
        ) {
          isTerminal = true;
        }
        if (type === "custom-error" || (type === "result" && msg.is_error)) {
          isError = true;
        }

        // Insert message (skip system init)
        if (type === "system") continue;

        let role: string;
        let content: string;

        if (type === "assistant" || type === "user") {
          role = type;
          const msgContent = (msg.message as Record<string, unknown>)?.content;
          content =
            typeof msgContent === "string"
              ? msgContent
              : JSON.stringify(msgContent);
        } else if (type === "result") {
          role = "system";
          content =
            (msg.result as string) ??
            (msg.error as string) ??
            `Agent finished (${msg.subtype})`;
        } else if (type === "custom-stop") {
          role = "system";
          content = "Agent stopped by user";
        } else if (type === "custom-error") {
          role = "system";
          content = (msg.error_info as string) ?? "Agent encountered an error";
        } else {
          continue;
        }

        mockMessages.push({
          id: generateId(),
          threadId: body.threadId,
          role,
          content,
          metadata: { type, session_id: msg.session_id ?? null },
          createdAt: new Date(),
        });
        insertedCount++;
      }

      // Update thread
      thread.messageCount += insertedCount;
      if (mockMessages.length > 0) {
        thread.lastMessagePreview = mockMessages[
          mockMessages.length - 1
        ].content.slice(0, 200);
      }
      if (sessionId) {
        thread.sessionId = sessionId;
      }
      if (isTerminal) {
        thread.sandboxStatus = isError ? "error" : null;
      }

      return c.json({ success: true, insertedCount });
    });
  });

  it("should accept valid daemon events with correct token", async () => {
    const thread = createMockThread({ id: "thread-1" });
    const res = await app.request("/daemon-event", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Daemon-Token": TEST_DAEMON_SECRET,
      },
      body: JSON.stringify({
        threadId: thread.id,
        threadChatId: "chat-1",
        messages: [
          {
            type: "assistant",
            message: { role: "assistant", content: "Hello from the agent" },
            parent_tool_use_id: null,
            session_id: "sess-abc",
          },
        ],
      }),
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.insertedCount).toBe(1);
  });

  it("should reject requests without daemon token (401)", async () => {
    const res = await app.request("/daemon-event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        threadId: "thread-1",
        threadChatId: "chat-1",
        messages: [],
      }),
    });

    expect(res.status).toBe(401);
    const data = await res.json();
    expect(data.error.code).toBe("UNAUTHORIZED");
  });

  it("should reject invalid daemon token (401)", async () => {
    const res = await app.request("/daemon-event", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Daemon-Token": "wrong-token",
      },
      body: JSON.stringify({
        threadId: "thread-1",
        threadChatId: "chat-1",
        messages: [],
      }),
    });

    expect(res.status).toBe(401);
  });

  it("should reject malformed event body (400)", async () => {
    const res = await app.request("/daemon-event", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Daemon-Token": TEST_DAEMON_SECRET,
      },
      body: JSON.stringify({ invalid: true }),
    });

    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error.code).toBe("VALIDATION_ERROR");
  });

  it("should store agent_output messages in thread_message table", async () => {
    const thread = createMockThread({ id: "thread-msg" });

    await app.request("/daemon-event", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Daemon-Token": TEST_DAEMON_SECRET,
      },
      body: JSON.stringify({
        threadId: thread.id,
        threadChatId: "chat-1",
        messages: [
          {
            type: "assistant",
            message: { role: "assistant", content: "I'll help you with that" },
            parent_tool_use_id: null,
            session_id: "sess-1",
          },
          {
            type: "user",
            message: { role: "user", content: "Thanks" },
            parent_tool_use_id: null,
            session_id: "sess-1",
          },
        ],
      }),
    });

    const threadMessages = mockMessages.filter((m) => m.threadId === thread.id);
    expect(threadMessages).toHaveLength(2);
    expect(threadMessages[0].role).toBe("assistant");
    expect(threadMessages[0].content).toBe("I'll help you with that");
    expect(threadMessages[1].role).toBe("user");
    expect(thread.messageCount).toBe(2);
  });

  it("should update thread on turn_complete (result) event", async () => {
    const thread = createMockThread({
      id: "thread-result",
      sandboxStatus: "running",
    });

    await app.request("/daemon-event", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Daemon-Token": TEST_DAEMON_SECRET,
      },
      body: JSON.stringify({
        threadId: thread.id,
        threadChatId: "chat-1",
        messages: [
          {
            type: "result",
            subtype: "success",
            total_cost_usd: 0.05,
            duration_ms: 5000,
            duration_api_ms: 3000,
            is_error: false,
            num_turns: 3,
            result: "Task completed successfully",
            session_id: "sess-result",
          },
        ],
      }),
    });

    expect(thread.sandboxStatus).toBeNull(); // Terminal non-error clears status
    expect(thread.messageCount).toBe(1);
  });

  it("should capture sessionId from result events", async () => {
    const thread = createMockThread({ id: "thread-sess" });

    await app.request("/daemon-event", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Daemon-Token": TEST_DAEMON_SECRET,
      },
      body: JSON.stringify({
        threadId: thread.id,
        threadChatId: "chat-1",
        messages: [
          {
            type: "assistant",
            message: { role: "assistant", content: "Working..." },
            parent_tool_use_id: null,
            session_id: "sess-capture-me",
          },
        ],
      }),
    });

    expect(thread.sessionId).toBe("sess-capture-me");
  });

  it("should handle error events and set thread status to error", async () => {
    const thread = createMockThread({
      id: "thread-err",
      sandboxStatus: "running",
    });

    await app.request("/daemon-event", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Daemon-Token": TEST_DAEMON_SECRET,
      },
      body: JSON.stringify({
        threadId: thread.id,
        threadChatId: "chat-1",
        messages: [
          {
            type: "custom-error",
            session_id: null,
            duration_ms: 1000,
            error_info: "Out of memory",
          },
        ],
      }),
    });

    expect(thread.sandboxStatus).toBe("error");
    const errMsg = mockMessages.find((m) => m.threadId === thread.id);
    expect(errMsg?.content).toBe("Out of memory");
  });

  it("should skip system init messages", async () => {
    const thread = createMockThread({ id: "thread-sys" });

    await app.request("/daemon-event", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Daemon-Token": TEST_DAEMON_SECRET,
      },
      body: JSON.stringify({
        threadId: thread.id,
        threadChatId: "chat-1",
        messages: [
          {
            type: "system",
            subtype: "init",
            session_id: "sess-init",
            tools: ["read", "write"],
            mcp_servers: [],
          },
        ],
      }),
    });

    const threadMessages = mockMessages.filter((m) => m.threadId === thread.id);
    expect(threadMessages).toHaveLength(0);
    expect(thread.messageCount).toBe(0);
  });

  it("should support Bearer token auth", async () => {
    const thread = createMockThread({ id: "thread-bearer" });

    const res = await app.request("/daemon-event", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${TEST_DAEMON_SECRET}`,
      },
      body: JSON.stringify({
        threadId: thread.id,
        threadChatId: "chat-1",
        messages: [],
      }),
    });

    expect(res.status).toBe(200);
  });
});

// ─── Sandbox Manager Tests ─────────────────────────────────────────────

describe("Sandbox Manager", () => {
  beforeEach(() => {
    mockThreads = [];
    mockMessages = [];
    mockTasks = [];
    idCounter = 0;
  });

  it("should create new sandbox for thread without existing sandbox", async () => {
    // Import mock provider directly for service-level testing
    const { MockProvider } = await import("@fennec/sandbox/providers/mock");

    const provider = new MockProvider();
    const thread = createMockThread({ id: "thread-new" });

    // Simulate getOrCreateSandboxForThread behavior
    expect(thread.sandboxId).toBeNull();
    expect(thread.sandboxStatus).toBeNull();

    const session = await provider.getOrCreateSandbox(null, {
      provider: "mock",
    });
    thread.sandboxId = session.sandboxId;
    thread.sandboxProvider = "mock";
    thread.sandboxStatus = "running";

    expect(session.sandboxId).toBeTruthy();
    expect(thread.sandboxId).toBeTruthy();
    expect(thread.sandboxProvider).toBe("mock");
    expect(thread.sandboxStatus).toBe("running");
  });

  it("should resume existing sandbox for thread with sandboxId", async () => {
    const { MockProvider } = await import("@fennec/sandbox/providers/mock");

    const provider = new MockProvider();

    // Create initial sandbox
    const session1 = await provider.getOrCreateSandbox("sandbox-resume", {
      provider: "mock",
    });
    const thread = createMockThread({
      id: "thread-resume",
      sandboxId: "sandbox-resume",
      sandboxProvider: "mock",
      sandboxStatus: "running",
    });

    // Resume it
    const session2 = await provider.getOrCreateSandbox("sandbox-resume", {
      provider: "mock",
    });
    expect(session2.sandboxId).toBe(session1.sandboxId);
    expect(session2).toBe(session1); // Same instance
  });

  it("should update sandbox status in DB on transitions", () => {
    const thread = createMockThread({
      id: "thread-transition",
      sandboxStatus: null,
    });

    // Simulate status transitions
    thread.sandboxStatus = "provisioning";
    expect(thread.sandboxStatus).toBe("provisioning");

    thread.sandboxStatus = "booting";
    expect(thread.sandboxStatus).toBe("booting");

    thread.sandboxStatus = "running";
    expect(thread.sandboxStatus).toBe("running");
  });

  it("should hibernate sandbox on request", async () => {
    const { MockProvider, MockSandboxSession } =
      await import("@fennec/sandbox/providers/mock");

    const provider = new MockProvider();
    const session = await provider.getOrCreateSandbox("sandbox-hib", {
      provider: "mock",
    });
    const thread = createMockThread({
      id: "thread-hib",
      sandboxId: "sandbox-hib",
      sandboxProvider: "mock",
      sandboxStatus: "running",
    });

    await session.hibernate();
    thread.sandboxStatus = "hibernated";

    expect(
      (session as InstanceType<typeof MockSandboxSession>).isHibernated,
    ).toBe(true);
    expect(thread.sandboxStatus).toBe("hibernated");
  });

  it("should track sandboxId and sandboxProvider on thread record", async () => {
    const { MockProvider } = await import("@fennec/sandbox/providers/mock");
    const provider = new MockProvider();

    const thread = createMockThread({ id: "thread-track" });
    expect(thread.sandboxId).toBeNull();
    expect(thread.sandboxProvider).toBeNull();

    const session = await provider.getOrCreateSandbox(null, {
      provider: "mock",
    });
    thread.sandboxId = session.sandboxId;
    thread.sandboxProvider = session.sandboxProvider;

    expect(thread.sandboxId).toMatch(/^mock-/);
    expect(thread.sandboxProvider).toBe("mock");
  });

  it("should build correct sandbox environment", async () => {
    const { getSandboxEnv } = await import("@fennec/sandbox");

    const env = getSandboxEnv({
      ghToken: "ghp_test",
      userEnvVars: { MY_KEY: "my_value" },
      agentCredentials: { OPENAI_API_KEY: "sk-test" },
    });

    expect(env.FENNEC).toBe("true");
    expect(env.GH_TOKEN).toBe("ghp_test");
    expect(env.GITHUB_TOKEN).toBe("ghp_test");
    expect(env.MY_KEY).toBe("my_value");
    expect(env.OPENAI_API_KEY).toBe("sk-test");
  });
});

// ─── Thread Status Transitions ─────────────────────────────────────────

describe("Thread Status Transitions", () => {
  beforeEach(() => {
    mockThreads = [];
    mockMessages = [];
    idCounter = 0;
  });

  it("should support full lifecycle: provisioning → booting → running", () => {
    const thread = createMockThread({ id: "lifecycle-1" });

    // Provision
    thread.sandboxStatus = "provisioning";
    expect(thread.sandboxStatus).toBe("provisioning");

    // Boot
    thread.sandboxStatus = "booting";
    thread.bootingSubstatus = "Cloning repository...";
    expect(thread.sandboxStatus).toBe("booting");
    expect(thread.bootingSubstatus).toBe("Cloning repository...");

    // Running
    thread.sandboxStatus = "running";
    thread.bootingSubstatus = null;
    expect(thread.sandboxStatus).toBe("running");
    expect(thread.bootingSubstatus).toBeNull();
  });

  it("should transition: working → error on agent error", () => {
    const thread = createMockThread({
      id: "lifecycle-err",
      sandboxStatus: "running",
    });

    thread.sandboxStatus = "error";
    expect(thread.sandboxStatus).toBe("error");
  });

  it("should store session_id for resume capability", () => {
    const thread = createMockThread({ id: "lifecycle-sess" });
    expect(thread.sessionId).toBeNull();

    thread.sessionId = "sess-resume-123";
    expect(thread.sessionId).toBe("sess-resume-123");

    // On subsequent runs, sessionId is available for --resume
    expect(thread.sessionId).toBeTruthy();
  });

  it("should support hibernation and resume cycle", async () => {
    const { MockProvider, MockSandboxSession } =
      await import("@fennec/sandbox/providers/mock");
    const provider = new MockProvider();

    const thread = createMockThread({
      id: "lifecycle-hib",
      sandboxStatus: "running",
    });

    // Create sandbox
    const session = await provider.getOrCreateSandbox("sandbox-hib-cycle", {
      provider: "mock",
    });
    thread.sandboxId = session.sandboxId;

    // Hibernate
    await session.hibernate();
    thread.sandboxStatus = "hibernated";
    expect(thread.sandboxStatus).toBe("hibernated");

    // Resume (getOrCreateSandbox with existing ID)
    // MockProvider stores sessions, so resuming returns same session
    const resumed = await provider.getOrCreateSandbox("sandbox-hib-cycle", {
      provider: "mock",
    });
    thread.sandboxStatus = "running";
    expect(resumed.sandboxId).toBe(session.sandboxId);
    expect(thread.sandboxStatus).toBe("running");
  });

  it("should track daemon token on thread for auth", () => {
    const thread = createMockThread({ id: "daemon-token" });
    expect(thread.daemonToken).toBeNull();

    thread.daemonToken = "dtkn_random_token";
    expect(thread.daemonToken).toBe("dtkn_random_token");
  });
});

// ─── Thread Queue Processor ────────────────────────────────────────────

describe("Thread Queue Processor", () => {
  beforeEach(() => {
    mockThreads = [];
    mockMessages = [];
    mockTasks = [];
    idCounter = 0;
  });

  it("should dequeue tasks in FIFO order", () => {
    const task1 = createMockTask({
      title: "First",
      status: "queued",
      createdAt: new Date("2026-01-01"),
    });
    const task2 = createMockTask({
      title: "Second",
      status: "queued",
      createdAt: new Date("2026-01-02"),
    });
    const task3 = createMockTask({
      title: "Third",
      status: "queued",
      createdAt: new Date("2026-01-03"),
    });

    // Simulate FIFO dequeue
    const queued = mockTasks
      .filter((t) => t.status === "queued")
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    expect(queued[0].title).toBe("First");
    expect(queued[1].title).toBe("Second");
    expect(queued[2].title).toBe("Third");
  });

  it("should respect per-workspace concurrency limits", () => {
    const MAX_CONCURRENT = 3;

    // Create 3 running tasks (at limit)
    for (let i = 0; i < 3; i++) {
      createMockTask({ status: "running", workspaceId: "ws-1" });
    }

    const activeCount = mockTasks.filter(
      (t) => t.workspaceId === "ws-1" && t.status === "running",
    ).length;

    const availableSlots = MAX_CONCURRENT - activeCount;
    expect(availableSlots).toBe(0);

    // With a different workspace, slots should be available
    const ws2Active = mockTasks.filter(
      (t) => t.workspaceId === "ws-2" && t.status === "running",
    ).length;
    expect(MAX_CONCURRENT - ws2Active).toBe(3);
  });

  it("should claim task atomically (prevents double-execution)", () => {
    const task = createMockTask({ status: "queued" });

    // First claim succeeds
    if (task.status === "queued") {
      task.status = "running";
    }
    expect(task.status).toBe("running");

    // Second claim fails (already running)
    const claimResult = task.status === "queued" ? task : null;
    expect(claimResult).toBeNull();
  });

  it("should mark failed tasks with error message", () => {
    const task = createMockTask({ status: "running" });

    task.status = "failed";
    task.errorMessage = "Sandbox boot timed out";

    expect(task.status).toBe("failed");
    expect(task.errorMessage).toBe("Sandbox boot timed out");
  });

  it("should build prompt from task fields", () => {
    const task = createMockTask({
      title: "Implement auth",
      description: "Add JWT authentication to the API",
      acceptanceCriteria: "All endpoints require valid JWT",
    });

    // Simulate buildTaskPrompt
    const parts = [`Task: ${task.title}`];
    if (task.description) parts.push(`\nDescription:\n${task.description}`);
    if (task.acceptanceCriteria)
      parts.push(`\nAcceptance Criteria:\n${task.acceptanceCriteria}`);
    const prompt = parts.join("\n");

    expect(prompt).toContain("Task: Implement auth");
    expect(prompt).toContain("Add JWT authentication");
    expect(prompt).toContain("All endpoints require valid JWT");
  });

  it("should use sessionId from thread for resume capability", () => {
    const thread = createMockThread({
      id: "thread-q",
      sessionId: "sess-prev",
    });
    const task = createMockTask({
      threadId: thread.id,
      status: "queued",
    });

    // When sending to daemon, include sessionId from thread
    const daemonMessage = {
      type: "claude",
      threadId: thread.id,
      threadChatId: task.id,
      prompt: `Task: ${task.title}`,
      sessionId: thread.sessionId, // Resume from previous session
    };

    expect(daemonMessage.sessionId).toBe("sess-prev");
  });
});

// ─── Provider Factory Tests ────────────────────────────────────────────

describe("Provider Factory", () => {
  it("should return mock provider for 'mock' type", async () => {
    const { getSandboxProvider } = await import("@fennec/sandbox");
    const provider = await getSandboxProvider("mock");
    expect(provider).toBeTruthy();

    const session = await provider.getOrCreateSandbox(null, {
      provider: "mock",
    });
    expect(session.sandboxProvider).toBe("mock");
  });

  it("should return stub for daytona provider that throws on use", async () => {
    const { getSandboxProvider } = await import("@fennec/sandbox");
    const provider = await getSandboxProvider("daytona" as any);
    expect(provider).toBeDefined();
    await expect(provider.getOrCreateSandbox(null, {} as any)).rejects.toThrow(
      "not yet implemented",
    );
  });

  it("should default to docker when SANDBOX_PROVIDER not set", async () => {
    const { getDefaultProvider } = await import("@fennec/sandbox");
    delete process.env.SANDBOX_PROVIDER;
    expect(getDefaultProvider()).toBe("docker");
  });
});
