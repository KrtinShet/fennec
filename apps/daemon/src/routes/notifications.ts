import { Hono } from "hono";

export interface NotificationRow {
  id: number;
  type: string;
  title: string;
  body: string | null;
  metadata: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationStoreRoutes {
  listNotifications(filter?: {
    unread?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<NotificationRow[]>;
  getUnreadCount(): Promise<number>;
  markRead(id: number): Promise<void>;
  markAllRead(): Promise<void>;
  createNotification(data: {
    type: string;
    title: string;
    body?: string;
    metadata?: Record<string, unknown>;
  }): Promise<NotificationRow>;
}

export function notificationRoutes(store: NotificationStoreRoutes): Hono {
  const app = new Hono();

  // List notifications with optional filters
  app.get("/api/notifications", async (c) => {
    const unreadParam = c.req.query("unread");
    const limitParam = c.req.query("limit");
    const offsetParam = c.req.query("offset");

    const unread = unreadParam === "true" ? true : undefined;
    const limit = limitParam ? parseInt(limitParam, 10) : 20;
    const offset = offsetParam ? parseInt(offsetParam, 10) : 0;

    const notifications = await store.listNotifications({ unread, limit, offset });
    return c.json(notifications);
  });

  // Get unread count
  app.get("/api/notifications/unread-count", async (c) => {
    const count = await store.getUnreadCount();
    return c.json({ count });
  });

  // Mark single notification as read
  app.patch("/api/notifications/:id/read", async (c) => {
    const id = parseInt(c.req.param("id"), 10);
    await store.markRead(id);
    return c.json({ ok: true });
  });

  // Mark all notifications as read
  app.post("/api/notifications/mark-all-read", async (c) => {
    await store.markAllRead();
    return c.json({ ok: true });
  });

  return app;
}
