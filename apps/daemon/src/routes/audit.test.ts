import { describe, it, expect, vi } from "vitest";
import { Hono } from "hono";
import { auditRoutes, type AuditStore, type AuditRecord } from "./audit.js";
import type { AuthUser } from "../middleware/auth-context.js";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const AUDIT_1: AuditRecord = {
  id: "audit-1",
  userId: "user-1",
  orgId: "org-1",
  email: "alice@example.com",
  role: "admin",
  action: "POST",
  path: "/api/tasks",
  resourceType: "tasks",
  resourceId: null,
  requestBody: { title: "New task", projectId: "p1" },
  responseStatus: 201,
  ipAddress: "127.0.0.1",
  durationMs: 42,
  createdAt: "2025-01-01T00:00:00Z",
};

const AUDIT_2: AuditRecord = {
  id: "audit-2",
  userId: "user-2",
  orgId: "org-1",
  email: "bob@example.com",
  role: "developer",
  action: "PATCH",
  path: "/api/tasks/task-1",
  resourceType: "tasks",
  resourceId: "task-1",
  requestBody: { status: "done" },
  responseStatus: 200,
  ipAddress: "10.0.0.1",
  durationMs: 15,
  createdAt: "2025-01-02T00:00:00Z",
};

const AUTH_ADMIN: AuthUser = { id: "user-1", email: "alice@example.com", orgId: "org-1", role: "admin" };
const AUTH_OWNER: AuthUser = { id: "user-3", email: "owner@example.com", orgId: "org-1", role: "owner" };
const AUTH_DEV: AuthUser = { id: "user-2", email: "bob@example.com", orgId: "org-1", role: "developer" };
const AUTH_VIEWER: AuthUser = { id: "user-4", email: "viewer@example.com", orgId: "org-1", role: "viewer" };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeStore(overrides?: Partial<AuditStore>): AuditStore {
  return {
    createAuditLog: vi.fn().mockResolvedValue(undefined),
    listAuditLogs: vi.fn().mockResolvedValue({ items: [AUDIT_1, AUDIT_2], total: 2 }),
    ...overrides,
  };
}

function createApp(store: AuditStore, authUser?: AuthUser): Hono {
  const app = new Hono();
  if (authUser) {
    app.use("/*", async (c, next) => {
      c.set("user", authUser);
      return next();
    });
  }
  app.route("", auditRoutes(store));
  return app;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("auditRoutes", () => {
  describe("GET /api/audit", () => {
    it("returns paginated audit logs for admin user", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_ADMIN);

      const res = await app.request("/api/audit");
      expect(res.status).toBe(200);

      const body = await res.json() as { items: AuditRecord[]; total: number; limit: number; offset: number };
      expect(body.items).toHaveLength(2);
      expect(body.total).toBe(2);
      expect(body.limit).toBe(50);
      expect(body.offset).toBe(0);
      expect(body.items[0]!.action).toBe("POST");
    });

    it("returns audit logs for owner user", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/audit");
      expect(res.status).toBe(200);

      const body = await res.json() as { items: AuditRecord[] };
      expect(body.items).toHaveLength(2);
    });

    it("returns 403 for developer role", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_DEV);

      const res = await app.request("/api/audit");
      expect(res.status).toBe(403);
    });

    it("returns 403 for viewer role", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_VIEWER);

      const res = await app.request("/api/audit");
      expect(res.status).toBe(403);
    });

    it("scopes results to caller's orgId", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_ADMIN);

      await app.request("/api/audit");
      expect(store.listAuditLogs).toHaveBeenCalledWith(
        expect.objectContaining({ orgId: "org-1" }),
      );
    });

    it("passes userId filter", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_ADMIN);

      await app.request("/api/audit?userId=user-2");
      expect(store.listAuditLogs).toHaveBeenCalledWith(
        expect.objectContaining({ orgId: "org-1", userId: "user-2" }),
      );
    });

    it("passes action filter", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_ADMIN);

      await app.request("/api/audit?action=POST");
      expect(store.listAuditLogs).toHaveBeenCalledWith(
        expect.objectContaining({ action: "POST" }),
      );
    });

    it("passes resourceType filter", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_ADMIN);

      await app.request("/api/audit?resourceType=tasks");
      expect(store.listAuditLogs).toHaveBeenCalledWith(
        expect.objectContaining({ resourceType: "tasks" }),
      );
    });

    it("passes date range filters", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_ADMIN);

      await app.request("/api/audit?startDate=2025-01-01&endDate=2025-01-31");
      expect(store.listAuditLogs).toHaveBeenCalledWith(
        expect.objectContaining({
          startDate: "2025-01-01",
          endDate: "2025-01-31",
        }),
      );
    });

    it("passes pagination parameters", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_ADMIN);

      await app.request("/api/audit?limit=10&offset=20");
      expect(store.listAuditLogs).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 10, offset: 20 }),
      );
    });

    it("caps limit at 200", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_ADMIN);

      await app.request("/api/audit?limit=500");
      expect(store.listAuditLogs).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 200 }),
      );
    });

    it("returns 401 when no auth context is set", async () => {
      const store = makeStore();
      // No auth user — in local mode requireRole passes through but user is undefined
      const app = new Hono();
      app.route("", auditRoutes(store));

      const res = await app.request("/api/audit");
      // requireRole lets through when no user set (local mode), but our route returns 401
      expect(res.status).toBe(401);
    });
  });
});
