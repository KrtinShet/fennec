import { Hono } from "hono";
import { z } from "zod";
import { randomBytes, scrypt } from "node:crypto";
import { promisify } from "node:util";
import type { AuthUser, AuthVariables, Role } from "../middleware/auth-context.js";
import { hasMinRole } from "../middleware/auth-context.js";

const scryptAsync = promisify(scrypt);

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface OrgRecord {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrgMemberRecord {
  id: string;
  userId: string;
  orgId: string;
  role: Role;
  createdAt: string;
}

export interface ApiKeyRecord {
  id: string;
  userId: string;
  orgId: string;
  keyHash: string;
  label: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface OrgStore {
  createOrg(data: { name: string; slug: string }): Promise<OrgRecord>;
  getOrg(id: string): Promise<OrgRecord | null>;
  listOrgsForUser(userId: string): Promise<OrgRecord[]>;

  addMember(data: { orgId: string; userId: string; role: Role }): Promise<OrgMemberRecord>;
  getMember(orgId: string, userId: string): Promise<OrgMemberRecord | null>;
  updateMemberRole(orgId: string, userId: string, role: Role): Promise<OrgMemberRecord | null>;
  removeMember(orgId: string, userId: string): Promise<boolean>;
  listMembers(orgId: string): Promise<OrgMemberRecord[]>;

  createApiKey(data: { userId: string; orgId: string; keyHash: string; label?: string }): Promise<ApiKeyRecord>;
  deleteApiKey(id: string, orgId: string): Promise<boolean>;
  listApiKeys(orgId: string, userId: string): Promise<Omit<ApiKeyRecord, "keyHash">[]>;
}

// ---------------------------------------------------------------------------
// Validation schemas
// ---------------------------------------------------------------------------

const createOrgSchema = z.object({
  name: z.string().min(1, "name is required"),
  slug: z.string().min(1, "slug is required").regex(/^[a-z0-9-]+$/, "slug must be lowercase alphanumeric with hyphens"),
});

const addMemberSchema = z.object({
  email: z.string().email().optional(),
  userId: z.string().min(1).optional(),
  role: z.enum(["viewer", "developer", "admin", "owner"]).optional().default("developer"),
}).refine(d => d.email || d.userId, { message: "email or userId is required" });

const updateMemberSchema = z.object({
  role: z.enum(["viewer", "developer", "admin", "owner"]),
});

const createApiKeySchema = z.object({
  label: z.string().optional(),
});

// ---------------------------------------------------------------------------
// API key helpers
// ---------------------------------------------------------------------------

function generateApiKey(): string {
  return `fnc_${randomBytes(32).toString("hex")}`;
}

async function hashApiKey(key: string): Promise<string> {
  const derived = (await scryptAsync(key, "fennec-api-key", 64)) as Buffer;
  return derived.toString("hex");
}

// ---------------------------------------------------------------------------
// Auth helper
// ---------------------------------------------------------------------------

type HonoContext = { get: (key: "user") => AuthUser | undefined };

function getAuthUser(c: HonoContext): AuthUser | null {
  const user = c.get("user");
  return user?.id ? user : null;
}

// ---------------------------------------------------------------------------
// User store for email lookup + member enrichment
// ---------------------------------------------------------------------------

export interface OrgUserStore {
  getUserByEmail(email: string): Promise<{ id: string } | null>;
  getUserById(id: string): Promise<{ id: string; email: string; name: string | null } | null>;
}

// ---------------------------------------------------------------------------
// Route factory
// ---------------------------------------------------------------------------

export function orgRoutes(store: OrgStore, userStore?: OrgUserStore): Hono<{ Variables: AuthVariables }> {
  const app = new Hono<{ Variables: AuthVariables }>();

  // --- POST /api/orgs ---
  app.post("/api/orgs", async (c) => {
    const user = getAuthUser(c);
    if (!user) {
      return c.json({ error: "Not authenticated" }, 401);
    }

    const body = await c.req.json();
    const parsed = createOrgSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
        400,
      );
    }

    const org = await store.createOrg(parsed.data);

    // Creator becomes owner
    await store.addMember({ orgId: org.id, userId: user.id, role: "owner" });

    return c.json(org, 201);
  });

  // --- GET /api/orgs ---
  app.get("/api/orgs", async (c) => {
    const user = getAuthUser(c);
    if (!user) {
      return c.json({ error: "Not authenticated" }, 401);
    }

    const orgs = await store.listOrgsForUser(user.id);
    return c.json(orgs);
  });

  // --- GET /api/orgs/:id ---
  app.get("/api/orgs/:id", async (c) => {
    const user = getAuthUser(c);
    if (!user) {
      return c.json({ error: "Not authenticated" }, 401);
    }

    const org = await store.getOrg(c.req.param("id"));
    if (!org) {
      return c.json({ error: "Organization not found" }, 404);
    }

    // Verify user is a member
    const membership = await store.getMember(org.id, user.id);
    if (!membership) {
      return c.json({ error: "Organization not found" }, 404);
    }

    return c.json(org);
  });

  // --- POST /api/orgs/:id/members ---
  app.post("/api/orgs/:id/members", async (c) => {
    const user = getAuthUser(c);
    if (!user) {
      return c.json({ error: "Not authenticated" }, 401);
    }

    const orgId = c.req.param("id");

    // Check caller is admin or owner
    const callerMembership = await store.getMember(orgId, user.id);
    if (!callerMembership || !hasMinRole(callerMembership.role, "admin")) {
      return c.json({ error: "Requires at least 'admin' role" }, 403);
    }

    const body = await c.req.json();
    const parsed = addMemberSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
        400,
      );
    }

    // Cannot assign a role higher than caller's own role
    if (!hasMinRole(callerMembership.role, parsed.data.role)) {
      return c.json({ error: "Cannot assign a role higher than your own" }, 403);
    }

    // Resolve userId — from email if provided, otherwise direct
    let resolvedUserId = parsed.data.userId;
    if (parsed.data.email && !resolvedUserId) {
      if (!userStore) {
        return c.json({ error: "Email-based lookup not available" }, 500);
      }
      const found = await userStore.getUserByEmail(parsed.data.email);
      if (!found) {
        return c.json({ error: "User not found. Send an invite instead." }, 404);
      }
      resolvedUserId = found.id;
    }

    if (!resolvedUserId) {
      return c.json({ error: "email or userId is required" }, 400);
    }

    // Check if already a member
    const existing = await store.getMember(orgId, resolvedUserId);
    if (existing) {
      return c.json({ error: "User is already a member" }, 409);
    }

    const member = await store.addMember({
      orgId,
      userId: resolvedUserId,
      role: parsed.data.role,
    });

    return c.json(member, 201);
  });

  // --- PATCH /api/orgs/:id/members/:userId ---
  app.patch("/api/orgs/:id/members/:userId", async (c) => {
    const user = getAuthUser(c);
    if (!user) {
      return c.json({ error: "Not authenticated" }, 401);
    }

    const orgId = c.req.param("id");
    const targetUserId = c.req.param("userId");

    const callerMembership = await store.getMember(orgId, user.id);
    if (!callerMembership || !hasMinRole(callerMembership.role, "admin")) {
      return c.json({ error: "Requires at least 'admin' role" }, 403);
    }

    const body = await c.req.json();
    const parsed = updateMemberSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
        400,
      );
    }

    // Cannot assign a role higher than caller's own
    if (!hasMinRole(callerMembership.role, parsed.data.role)) {
      return c.json({ error: "Cannot assign a role higher than your own" }, 403);
    }

    const updated = await store.updateMemberRole(orgId, targetUserId, parsed.data.role);
    if (!updated) {
      return c.json({ error: "Member not found" }, 404);
    }

    return c.json(updated);
  });

  // --- DELETE /api/orgs/:id/members/:userId ---
  app.delete("/api/orgs/:id/members/:userId", async (c) => {
    const user = getAuthUser(c);
    if (!user) {
      return c.json({ error: "Not authenticated" }, 401);
    }

    const orgId = c.req.param("id");
    const targetUserId = c.req.param("userId");

    const callerMembership = await store.getMember(orgId, user.id);
    if (!callerMembership || !hasMinRole(callerMembership.role, "admin")) {
      return c.json({ error: "Requires at least 'admin' role" }, 403);
    }

    // Cannot remove an owner unless you're also owner
    const targetMembership = await store.getMember(orgId, targetUserId);
    if (targetMembership && !hasMinRole(callerMembership.role, targetMembership.role)) {
      return c.json({ error: "Cannot remove a member with equal or higher role" }, 403);
    }

    const deleted = await store.removeMember(orgId, targetUserId);
    if (!deleted) {
      return c.json({ error: "Member not found" }, 404);
    }

    return c.json({ ok: true });
  });

  // --- GET /api/orgs/:id/members ---
  app.get("/api/orgs/:id/members", async (c) => {
    const user = getAuthUser(c);
    if (!user) {
      return c.json({ error: "Not authenticated" }, 401);
    }

    const orgId = c.req.param("id");

    // Verify caller is a member
    const membership = await store.getMember(orgId, user.id);
    if (!membership) {
      return c.json({ error: "Organization not found" }, 404);
    }

    const members = await store.listMembers(orgId);

    // Enrich members with user email/name if userStore is available
    if (userStore) {
      const enriched = await Promise.all(
        members.map(async (m) => {
          const u = await userStore.getUserById(m.userId);
          return { ...m, email: u?.email ?? null, name: u?.name ?? null };
        }),
      );
      return c.json(enriched);
    }

    return c.json(members);
  });

  // --- POST /api/orgs/:id/api-keys ---
  app.post("/api/orgs/:id/api-keys", async (c) => {
    const user = getAuthUser(c);
    if (!user) {
      return c.json({ error: "Not authenticated" }, 401);
    }

    const orgId = c.req.param("id");

    // Verify caller is a member
    const membership = await store.getMember(orgId, user.id);
    if (!membership) {
      return c.json({ error: "Organization not found" }, 404);
    }

    const body = await c.req.json().catch(() => ({}));
    const parsed = createApiKeySchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
        400,
      );
    }

    const rawKey = generateApiKey();
    const keyHash = await hashApiKey(rawKey);

    const record = await store.createApiKey({
      userId: user.id,
      orgId,
      keyHash,
      label: parsed.data.label,
    });

    // Return the raw key ONLY on creation — it's never retrievable again
    return c.json(
      {
        id: record.id,
        key: rawKey,
        label: record.label,
        createdAt: record.createdAt,
      },
      201,
    );
  });

  // --- DELETE /api/orgs/:id/api-keys/:keyId ---
  app.delete("/api/orgs/:id/api-keys/:keyId", async (c) => {
    const user = getAuthUser(c);
    if (!user) {
      return c.json({ error: "Not authenticated" }, 401);
    }

    const orgId = c.req.param("id");

    // Verify caller is a member
    const membership = await store.getMember(orgId, user.id);
    if (!membership) {
      return c.json({ error: "Organization not found" }, 404);
    }

    const deleted = await store.deleteApiKey(c.req.param("keyId"), orgId);
    if (!deleted) {
      return c.json({ error: "API key not found" }, 404);
    }

    return c.json({ ok: true });
  });

  // --- GET /api/orgs/:id/api-keys ---
  app.get("/api/orgs/:id/api-keys", async (c) => {
    const user = getAuthUser(c);
    if (!user) {
      return c.json({ error: "Not authenticated" }, 401);
    }

    const orgId = c.req.param("id");

    // Verify caller is a member
    const membership = await store.getMember(orgId, user.id);
    if (!membership) {
      return c.json({ error: "Organization not found" }, 404);
    }

    const keys = await store.listApiKeys(orgId, user.id);
    return c.json(keys);
  });

  return app;
}

// Export helpers for testing
export { hashApiKey, generateApiKey };
