import { describe, it, expect, vi } from "vitest";
import { chatRoutes, type ChatStore } from "./chat.js";

const THREAD_1 = {
  id: "th1",
  projectId: "p1",
  title: "Debug auth",
  metadata: {},
  createdAt: new Date("2025-01-01"),
  updatedAt: new Date("2025-01-01"),
};

const MESSAGE_1 = {
  id: "m1",
  threadId: "th1",
  role: "user",
  content: "How do I fix the auth bug?",
  metadata: {},
  createdAt: new Date("2025-01-01"),
};

function makeStore(overrides?: Partial<ChatStore>): ChatStore {
  return {
    createThread: vi.fn().mockResolvedValue(THREAD_1),
    listThreads: vi.fn().mockResolvedValue([THREAD_1]),
    getThread: vi.fn().mockResolvedValue(THREAD_1),
    updateThread: vi.fn().mockResolvedValue({ ...THREAD_1, title: "Updated" }),
    deleteThread: vi.fn().mockResolvedValue(true),
    createMessage: vi.fn().mockResolvedValue(MESSAGE_1),
    listMessages: vi.fn().mockResolvedValue([MESSAGE_1]),
    ...overrides,
  };
}

describe("chatRoutes", () => {
  // Chat routes without an agentManager — just thread/message CRUD
  describe("GET /api/chat/threads", () => {
    it("returns thread list", async () => {
      const store = makeStore();
      const app = chatRoutes(store);
      const res = await app.request("/api/chat/threads");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].id).toBe("th1");
    });

    it("passes projectId filter", async () => {
      const store = makeStore();
      const app = chatRoutes(store);
      await app.request("/api/chat/threads?projectId=p1");
      expect(store.listThreads).toHaveBeenCalledWith({ projectId: "p1" });
    });

    it("passes undefined when no projectId", async () => {
      const store = makeStore();
      const app = chatRoutes(store);
      await app.request("/api/chat/threads");
      expect(store.listThreads).toHaveBeenCalledWith(undefined);
    });
  });

  describe("POST /api/chat/threads", () => {
    it("creates thread and returns 201", async () => {
      const store = makeStore();
      const app = chatRoutes(store);
      const res = await app.request("/api/chat/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "New thread" }),
      });
      expect(res.status).toBe(201);
      expect(store.createThread).toHaveBeenCalled();
    });

    it("returns 400 when title missing", async () => {
      const store = makeStore();
      const app = chatRoutes(store);
      const res = await app.request("/api/chat/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      expect(res.status).toBe(400);
    });
  });

  describe("GET /api/chat/threads/:id", () => {
    it("returns thread by id", async () => {
      const app = chatRoutes(makeStore());
      const res = await app.request("/api/chat/threads/th1");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.title).toBe("Debug auth");
    });

    it("returns 404 for missing thread", async () => {
      const app = chatRoutes(makeStore({ getThread: vi.fn().mockResolvedValue(null) }));
      const res = await app.request("/api/chat/threads/missing");
      expect(res.status).toBe(404);
    });
  });

  describe("PATCH /api/chat/threads/:id", () => {
    it("updates thread", async () => {
      const store = makeStore();
      const app = chatRoutes(store);
      const res = await app.request("/api/chat/threads/th1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Updated" }),
      });
      expect(res.status).toBe(200);
      expect(store.updateThread).toHaveBeenCalledWith("th1", { title: "Updated" });
    });

    it("returns 404 for missing thread", async () => {
      const app = chatRoutes(makeStore({ updateThread: vi.fn().mockResolvedValue(null) }));
      const res = await app.request("/api/chat/threads/missing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "x" }),
      });
      expect(res.status).toBe(404);
    });
  });

  describe("DELETE /api/chat/threads/:id", () => {
    it("deletes thread", async () => {
      const app = chatRoutes(makeStore());
      const res = await app.request("/api/chat/threads/th1", { method: "DELETE" });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ok).toBe(true);
    });

    it("returns 404 for missing thread", async () => {
      const app = chatRoutes(makeStore({ deleteThread: vi.fn().mockResolvedValue(false) }));
      const res = await app.request("/api/chat/threads/missing", { method: "DELETE" });
      expect(res.status).toBe(404);
    });
  });

  describe("GET /api/chat/threads/:id/messages", () => {
    it("returns messages for thread", async () => {
      const app = chatRoutes(makeStore());
      const res = await app.request("/api/chat/threads/th1/messages");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].role).toBe("user");
    });

    it("returns 404 for missing thread", async () => {
      const app = chatRoutes(makeStore({ getThread: vi.fn().mockResolvedValue(null) }));
      const res = await app.request("/api/chat/threads/missing/messages");
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/chat/threads/:id/messages", () => {
    it("creates message and returns 201", async () => {
      const store = makeStore();
      const app = chatRoutes(store);
      const res = await app.request("/api/chat/threads/th1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "user", content: "Hello" }),
      });
      expect(res.status).toBe(201);
      expect(store.createMessage).toHaveBeenCalled();
    });

    it("returns 404 for missing thread", async () => {
      const app = chatRoutes(makeStore({ getThread: vi.fn().mockResolvedValue(null) }));
      const res = await app.request("/api/chat/threads/missing/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "user", content: "Hello" }),
      });
      expect(res.status).toBe(404);
    });
  });

  // Agent bridge endpoints are only available when agentManager is provided
  describe("agent endpoints without manager", () => {
    it("spawn returns 404 without agent manager", async () => {
      const app = chatRoutes(makeStore());
      const res = await app.request("/api/chat/threads/th1/spawn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "help" }),
      });
      expect(res.status).toBe(404);
    });

    it("agent-status returns 404 without agent manager", async () => {
      const app = chatRoutes(makeStore());
      const res = await app.request("/api/chat/threads/th1/agent-status");
      expect(res.status).toBe(404);
    });
  });
});
