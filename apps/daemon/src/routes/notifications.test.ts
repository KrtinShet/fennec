import { describe, it, expect, vi } from "vitest";
import {
  notificationRoutes,
  type NotificationStoreRoutes,
  type NotificationRow,
} from "./notifications.js";

const NOW = "2025-01-15T12:00:00.000Z";

const NOTIFICATIONS: NotificationRow[] = [
  {
    id: 1,
    type: "task_completed",
    title: "Task completed: abc12345",
    body: "Fix auth bug",
    metadata: { taskId: "abc12345-0000-0000-0000-000000000000" },
    readAt: null,
    createdAt: NOW,
  },
  {
    id: 2,
    type: "agent_spawned",
    title: "Agent spawned: sess1234",
    body: null,
    metadata: { sessionId: "sess1234" },
    readAt: "2025-01-15T12:05:00.000Z",
    createdAt: NOW,
  },
];

function makeStore(overrides?: Partial<NotificationStoreRoutes>): NotificationStoreRoutes {
  return {
    listNotifications: vi.fn().mockResolvedValue(NOTIFICATIONS),
    getUnreadCount: vi.fn().mockResolvedValue(1),
    markRead: vi.fn().mockResolvedValue(undefined),
    markAllRead: vi.fn().mockResolvedValue(undefined),
    createNotification: vi.fn().mockResolvedValue(NOTIFICATIONS[0]),
    ...overrides,
  };
}

describe("notificationRoutes", () => {
  describe("GET /api/notifications", () => {
    it("returns notification list", async () => {
      const store = makeStore();
      const app = notificationRoutes(store);
      const res = await app.request("/api/notifications");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(2);
      expect(body[0].type).toBe("task_completed");
      expect(body[1].type).toBe("agent_spawned");
    });

    it("passes default limit and offset", async () => {
      const store = makeStore();
      const app = notificationRoutes(store);
      await app.request("/api/notifications");
      expect(store.listNotifications).toHaveBeenCalledWith({
        unread: undefined,
        limit: 20,
        offset: 0,
      });
    });

    it("passes custom limit and offset", async () => {
      const store = makeStore();
      const app = notificationRoutes(store);
      await app.request("/api/notifications?limit=5&offset=10");
      expect(store.listNotifications).toHaveBeenCalledWith({
        unread: undefined,
        limit: 5,
        offset: 10,
      });
    });

    it("filters by unread", async () => {
      const store = makeStore();
      const app = notificationRoutes(store);
      await app.request("/api/notifications?unread=true");
      expect(store.listNotifications).toHaveBeenCalledWith({
        unread: true,
        limit: 20,
        offset: 0,
      });
    });

    it("returns empty array when no notifications", async () => {
      const store = makeStore({
        listNotifications: vi.fn().mockResolvedValue([]),
      });
      const app = notificationRoutes(store);
      const res = await app.request("/api/notifications");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toEqual([]);
    });
  });

  describe("GET /api/notifications/unread-count", () => {
    it("returns unread count", async () => {
      const store = makeStore();
      const app = notificationRoutes(store);
      const res = await app.request("/api/notifications/unread-count");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.count).toBe(1);
    });

    it("returns zero when no unread", async () => {
      const store = makeStore({
        getUnreadCount: vi.fn().mockResolvedValue(0),
      });
      const app = notificationRoutes(store);
      const res = await app.request("/api/notifications/unread-count");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.count).toBe(0);
    });
  });

  describe("PATCH /api/notifications/:id/read", () => {
    it("marks notification as read", async () => {
      const store = makeStore();
      const app = notificationRoutes(store);
      const res = await app.request("/api/notifications/1/read", {
        method: "PATCH",
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(store.markRead).toHaveBeenCalledWith(1);
    });

    it("passes correct id", async () => {
      const store = makeStore();
      const app = notificationRoutes(store);
      await app.request("/api/notifications/42/read", { method: "PATCH" });
      expect(store.markRead).toHaveBeenCalledWith(42);
    });
  });

  describe("POST /api/notifications/mark-all-read", () => {
    it("marks all notifications as read", async () => {
      const store = makeStore();
      const app = notificationRoutes(store);
      const res = await app.request("/api/notifications/mark-all-read", {
        method: "POST",
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(store.markAllRead).toHaveBeenCalled();
    });
  });
});
