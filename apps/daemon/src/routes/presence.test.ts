import { describe, it, expect, vi, beforeEach } from "vitest";
import { Hono } from "hono";
import { presenceRoutes } from "./presence.js";
import type { PresenceService } from "../services/presence-service.js";
import type { AuthUser } from "../middleware/auth-context.js";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const AUTH_USER: AuthUser = {
  id: "user-1",
  email: "alice@example.com",
  orgId: "org-1",
  role: "developer",
};

const ONLINE_USER = {
  userId: "user-1",
  email: "alice@example.com",
  orgId: "org-1",
  lastActive: "2025-01-01T00:00:00.000Z",
  currentAction: "api.presence",
};

const ACTIVE_AGENT = {
  sessionId: "sess-1",
  taskId: "task-1",
  userId: "user-1",
  orgId: "org-1",
  status: "running" as const,
  startedAt: "2025-01-01T00:00:00.000Z",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makePresenceService(overrides?: Partial<PresenceService>): PresenceService {
  return {
    start: vi.fn(),
    trackActivity: vi.fn(),
    getOnlineUsers: vi.fn().mockReturnValue([ONLINE_USER]),
    getActiveAgents: vi.fn().mockReturnValue([ACTIVE_AGENT]),
    cleanup: vi.fn(),
    ...overrides,
  } as unknown as PresenceService;
}

function createApp(presenceService: PresenceService, authUser?: AuthUser): Hono {
  const app = new Hono();
  if (authUser) {
    app.use("/*", async (c, next) => {
      c.set("user", authUser);
      return next();
    });
  }
  app.route("", presenceRoutes(presenceService));
  return app;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("presenceRoutes", () => {
  let service: PresenceService;

  beforeEach(() => {
    service = makePresenceService();
  });

  describe("GET /api/presence", () => {
    it("returns online users and active agents for authenticated user", async () => {
      const app = createApp(service, AUTH_USER);

      const res = await app.request("/api/presence");
      expect(res.status).toBe(200);

      const body = (await res.json()) as { users: unknown[]; agents: unknown[] };
      expect(body.users).toHaveLength(1);
      expect(body.agents).toHaveLength(1);
      expect(body.users[0]).toEqual(ONLINE_USER);
      expect(body.agents[0]).toEqual(ACTIVE_AGENT);
    });

    it("uses orgId from auth context", async () => {
      const app = createApp(service, AUTH_USER);

      await app.request("/api/presence");
      expect(service.getOnlineUsers).toHaveBeenCalledWith("org-1");
      expect(service.getActiveAgents).toHaveBeenCalledWith("org-1");
    });

    it("tracks the API call as activity", async () => {
      const app = createApp(service, AUTH_USER);

      await app.request("/api/presence");
      expect(service.trackActivity).toHaveBeenCalledWith(
        "user-1",
        "org-1",
        "alice@example.com",
        "api.presence",
      );
    });

    it("falls back to orgId query param when no auth", async () => {
      const app = createApp(service);

      const res = await app.request("/api/presence?orgId=org-2");
      expect(res.status).toBe(200);
      expect(service.getOnlineUsers).toHaveBeenCalledWith("org-2");
      expect(service.getActiveAgents).toHaveBeenCalledWith("org-2");
    });

    it("returns 400 when no orgId available", async () => {
      const app = createApp(service);

      const res = await app.request("/api/presence");
      expect(res.status).toBe(400);
      const body = (await res.json()) as { error: string };
      expect(body.error).toContain("orgId is required");
    });

    it("returns empty arrays when no presence data", async () => {
      const emptyService = makePresenceService({
        getOnlineUsers: vi.fn().mockReturnValue([]),
        getActiveAgents: vi.fn().mockReturnValue([]),
      });
      const app = createApp(emptyService, AUTH_USER);

      const res = await app.request("/api/presence");
      expect(res.status).toBe(200);

      const body = (await res.json()) as { users: unknown[]; agents: unknown[] };
      expect(body.users).toHaveLength(0);
      expect(body.agents).toHaveLength(0);
    });
  });
});
