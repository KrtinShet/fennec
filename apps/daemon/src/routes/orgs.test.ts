import { describe, it, expect, vi } from "vitest";
import { Hono } from "hono";
import {
  orgRoutes,
  type OrgStore,
  type OrgRecord,
  type OrgMemberRecord,
  type ApiKeyRecord,
} from "./orgs.js";
import type { AuthUser } from "../middleware/auth-context.js";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const ORG_1: OrgRecord = {
  id: "org-1",
  name: "Acme Corp",
  slug: "acme-corp",
  createdAt: "2025-01-01T00:00:00Z",
  updatedAt: "2025-01-01T00:00:00Z",
};

const MEMBER_OWNER: OrgMemberRecord = {
  id: "mem-1",
  userId: "user-1",
  orgId: "org-1",
  role: "owner",
  createdAt: "2025-01-01T00:00:00Z",
};

const MEMBER_DEV: OrgMemberRecord = {
  id: "mem-2",
  userId: "user-2",
  orgId: "org-1",
  role: "developer",
  createdAt: "2025-01-01T00:00:00Z",
};

const API_KEY_1: ApiKeyRecord = {
  id: "key-1",
  userId: "user-1",
  orgId: "org-1",
  keyHash: "hashed-key",
  label: "My key",
  lastUsedAt: null,
  createdAt: "2025-01-01T00:00:00Z",
};

const AUTH_OWNER: AuthUser = { id: "user-1", email: "alice@example.com", orgId: "org-1", role: "owner" };
const AUTH_DEV: AuthUser = { id: "user-2", email: "bob@example.com", orgId: "org-1", role: "developer" };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeStore(overrides?: Partial<OrgStore>): OrgStore {
  return {
    createOrg: vi.fn().mockResolvedValue(ORG_1),
    getOrg: vi.fn().mockResolvedValue(ORG_1),
    listOrgsForUser: vi.fn().mockResolvedValue([ORG_1]),
    addMember: vi.fn().mockResolvedValue(MEMBER_OWNER),
    getMember: vi.fn().mockResolvedValue(MEMBER_OWNER),
    updateMemberRole: vi.fn().mockResolvedValue(MEMBER_DEV),
    removeMember: vi.fn().mockResolvedValue(true),
    listMembers: vi.fn().mockResolvedValue([MEMBER_OWNER, MEMBER_DEV]),
    createApiKey: vi.fn().mockResolvedValue(API_KEY_1),
    deleteApiKey: vi.fn().mockResolvedValue(true),
    listApiKeys: vi.fn().mockResolvedValue([{ id: "key-1", userId: "user-1", orgId: "org-1", label: "My key", lastUsedAt: null, createdAt: "2025-01-01T00:00:00Z" }]),
    ...overrides,
  };
}

/** Wraps orgRoutes with a fake auth middleware that sets the given user. */
function createApp(store: OrgStore, authUser?: AuthUser): Hono {
  const app = new Hono();
  if (authUser) {
    app.use("/*", async (c, next) => {
      c.set("user", authUser);
      return next();
    });
  }
  app.route("", orgRoutes(store));
  return app;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("orgRoutes", () => {
  // --- Org CRUD ---

  describe("POST /api/orgs", () => {
    it("creates org and adds creator as owner", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Acme Corp", slug: "acme-corp" }),
      });

      expect(res.status).toBe(201);
      const body = await res.json() as OrgRecord;
      expect(body.name).toBe("Acme Corp");
      expect(store.createOrg).toHaveBeenCalledWith({ name: "Acme Corp", slug: "acme-corp" });
      expect(store.addMember).toHaveBeenCalledWith({ orgId: "org-1", userId: "user-1", role: "owner" });
    });

    it("returns 401 when not authenticated", async () => {
      const store = makeStore();
      const app = createApp(store);

      const res = await app.request("/api/orgs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Acme Corp", slug: "acme-corp" }),
      });

      expect(res.status).toBe(401);
    });

    it("returns 400 for missing name", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: "acme" }),
      });

      expect(res.status).toBe(400);
    });

    it("returns 400 for invalid slug", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Acme", slug: "INVALID SLUG!" }),
      });

      expect(res.status).toBe(400);
    });
  });

  describe("GET /api/orgs", () => {
    it("lists orgs for authenticated user", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs");
      expect(res.status).toBe(200);
      const body = await res.json() as OrgRecord[];
      expect(body).toHaveLength(1);
      expect(store.listOrgsForUser).toHaveBeenCalledWith("user-1");
    });

    it("returns 401 when not authenticated", async () => {
      const store = makeStore();
      const app = createApp(store);
      const res = await app.request("/api/orgs");
      expect(res.status).toBe(401);
    });
  });

  describe("GET /api/orgs/:id", () => {
    it("returns org detail for members", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs/org-1");
      expect(res.status).toBe(200);
      const body = await res.json() as OrgRecord;
      expect(body.slug).toBe("acme-corp");
    });

    it("returns 404 for non-members", async () => {
      const store = makeStore({
        getMember: vi.fn().mockResolvedValue(null),
      });
      const app = createApp(store, AUTH_DEV);

      const res = await app.request("/api/orgs/org-1");
      expect(res.status).toBe(404);
    });

    it("returns 404 for non-existent org", async () => {
      const store = makeStore({
        getOrg: vi.fn().mockResolvedValue(null),
      });
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs/missing");
      expect(res.status).toBe(404);
    });
  });

  // --- Member management ---

  describe("POST /api/orgs/:id/members", () => {
    it("adds member with role", async () => {
      const store = makeStore({
        getMember: vi.fn()
          .mockResolvedValueOnce(MEMBER_OWNER)  // caller check
          .mockResolvedValueOnce(null),          // existing member check
      });
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs/org-1/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: "user-3", role: "developer" }),
      });

      expect(res.status).toBe(201);
      expect(store.addMember).toHaveBeenCalledWith({
        orgId: "org-1",
        userId: "user-3",
        role: "developer",
      });
    });

    it("returns 403 for developer trying to add member", async () => {
      const store = makeStore({
        getMember: vi.fn().mockResolvedValue(MEMBER_DEV),
      });
      const app = createApp(store, AUTH_DEV);

      const res = await app.request("/api/orgs/org-1/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: "user-3", role: "developer" }),
      });

      expect(res.status).toBe(403);
    });

    it("returns 403 when assigning higher role than own", async () => {
      const adminMember: OrgMemberRecord = { ...MEMBER_OWNER, role: "admin" };
      const store = makeStore({
        getMember: vi.fn()
          .mockResolvedValueOnce(adminMember)  // caller is admin
          .mockResolvedValueOnce(null),        // no existing member
      });
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs/org-1/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: "user-3", role: "owner" }),
      });

      expect(res.status).toBe(403);
      const body = await res.json() as { error: string };
      expect(body.error).toContain("higher than your own");
    });

    it("returns 409 when user is already a member", async () => {
      const store = makeStore({
        getMember: vi.fn()
          .mockResolvedValueOnce(MEMBER_OWNER)  // caller check
          .mockResolvedValueOnce(MEMBER_DEV),    // target already exists
      });
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs/org-1/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: "user-2", role: "developer" }),
      });

      expect(res.status).toBe(409);
    });

    it("returns 400 for missing userId", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs/org-1/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "developer" }),
      });

      expect(res.status).toBe(400);
    });
  });

  describe("PATCH /api/orgs/:id/members/:userId", () => {
    it("updates member role", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs/org-1/members/user-2", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "admin" }),
      });

      expect(res.status).toBe(200);
      expect(store.updateMemberRole).toHaveBeenCalledWith("org-1", "user-2", "admin");
    });

    it("returns 403 for non-admin", async () => {
      const store = makeStore({
        getMember: vi.fn().mockResolvedValue(MEMBER_DEV),
      });
      const app = createApp(store, AUTH_DEV);

      const res = await app.request("/api/orgs/org-1/members/user-3", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "developer" }),
      });

      expect(res.status).toBe(403);
    });

    it("returns 404 for non-existent member", async () => {
      const store = makeStore({
        updateMemberRole: vi.fn().mockResolvedValue(null),
      });
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs/org-1/members/missing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "developer" }),
      });

      expect(res.status).toBe(404);
    });

    it("returns 400 for invalid role", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs/org-1/members/user-2", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "superadmin" }),
      });

      expect(res.status).toBe(400);
    });
  });

  describe("DELETE /api/orgs/:id/members/:userId", () => {
    it("removes member", async () => {
      const store = makeStore({
        getMember: vi.fn()
          .mockResolvedValueOnce(MEMBER_OWNER)  // caller
          .mockResolvedValueOnce(MEMBER_DEV),    // target
      });
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs/org-1/members/user-2", { method: "DELETE" });
      expect(res.status).toBe(200);
      expect(store.removeMember).toHaveBeenCalledWith("org-1", "user-2");
    });

    it("returns 403 for non-admin", async () => {
      const store = makeStore({
        getMember: vi.fn().mockResolvedValue(MEMBER_DEV),
      });
      const app = createApp(store, AUTH_DEV);

      const res = await app.request("/api/orgs/org-1/members/user-3", { method: "DELETE" });
      expect(res.status).toBe(403);
    });

    it("returns 404 when member not found", async () => {
      const store = makeStore({
        getMember: vi.fn()
          .mockResolvedValueOnce(MEMBER_OWNER)  // caller
          .mockResolvedValueOnce(null),          // target doesn't exist
        removeMember: vi.fn().mockResolvedValue(false),
      });
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs/org-1/members/missing", { method: "DELETE" });
      expect(res.status).toBe(404);
    });
  });

  describe("GET /api/orgs/:id/members", () => {
    it("lists members", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs/org-1/members");
      expect(res.status).toBe(200);
      const body = await res.json() as OrgMemberRecord[];
      expect(body).toHaveLength(2);
    });

    it("returns 404 for non-member", async () => {
      const store = makeStore({
        getMember: vi.fn().mockResolvedValue(null),
      });
      const app = createApp(store, AUTH_DEV);

      const res = await app.request("/api/orgs/org-1/members");
      expect(res.status).toBe(404);
    });
  });

  // --- API keys ---

  describe("POST /api/orgs/:id/api-keys", () => {
    it("creates API key and returns raw key", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs/org-1/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: "CI key" }),
      });

      expect(res.status).toBe(201);
      const body = await res.json() as { id: string; key: string; label: string | null };
      expect(body.id).toBe("key-1");
      expect(body.key).toMatch(/^fnc_/);
      expect(store.createApiKey).toHaveBeenCalledWith(
        expect.objectContaining({ userId: "user-1", orgId: "org-1", label: "CI key" }),
      );
    });

    it("creates key without label", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs/org-1/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      expect(res.status).toBe(201);
    });

    it("returns 404 for non-member", async () => {
      const store = makeStore({
        getMember: vi.fn().mockResolvedValue(null),
      });
      const app = createApp(store, AUTH_DEV);

      const res = await app.request("/api/orgs/org-1/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      expect(res.status).toBe(404);
    });
  });

  describe("DELETE /api/orgs/:id/api-keys/:keyId", () => {
    it("deletes API key", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs/org-1/api-keys/key-1", { method: "DELETE" });
      expect(res.status).toBe(200);
      expect(store.deleteApiKey).toHaveBeenCalledWith("key-1", "org-1");
    });

    it("returns 404 when key not found", async () => {
      const store = makeStore({
        deleteApiKey: vi.fn().mockResolvedValue(false),
      });
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs/org-1/api-keys/missing", { method: "DELETE" });
      expect(res.status).toBe(404);
    });
  });

  describe("GET /api/orgs/:id/api-keys", () => {
    it("lists API keys without hashes", async () => {
      const store = makeStore();
      const app = createApp(store, AUTH_OWNER);

      const res = await app.request("/api/orgs/org-1/api-keys");
      expect(res.status).toBe(200);
      const body = await res.json() as Array<Record<string, unknown>>;
      expect(body).toHaveLength(1);
      // keyHash should NOT be in the response
      expect(body[0]).not.toHaveProperty("keyHash");
      expect(store.listApiKeys).toHaveBeenCalledWith("org-1", "user-1");
    });
  });
});
