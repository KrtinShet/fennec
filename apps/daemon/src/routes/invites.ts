import { Hono } from "hono";
import { z } from "zod";
import { randomBytes } from "node:crypto";
import type { AuthUser, AuthVariables, Role } from "../middleware/auth-context.js";
import { hasMinRole } from "../middleware/auth-context.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface InviteRecord {
  id: string;
  orgId: string;
  email: string;
  role: string;
  token: string;
  invitedBy: string;
  expiresAt: Date | string;
  acceptedAt: Date | string | null;
  createdAt: Date | string;
}

export interface InviteStore {
  createInvite(data: {
    orgId: string;
    email: string;
    role: string;
    invitedBy: string;
    token: string;
    expiresAt: Date;
  }): Promise<InviteRecord>;
  getInviteByToken(token: string): Promise<InviteRecord | null>;
  acceptInvite(token: string): Promise<InviteRecord | null>;
  listInvites(orgId: string): Promise<InviteRecord[]>;
  deleteInvite(id: string): Promise<boolean>;
}

export interface InviteUserStore {
  getUserByEmail(email: string): Promise<{ id: string } | null>;
  getUserById(id: string): Promise<{ id: string; name: string | null } | null>;
}

export interface InviteOrgStore {
  addMember(data: { orgId: string; userId: string; role: Role }): Promise<unknown>;
  getMember(orgId: string, userId: string): Promise<unknown | null>;
  getOrg(id: string): Promise<{ id: string; name: string; slug: string } | null>;
}

// ---------------------------------------------------------------------------
// Validation schemas
// ---------------------------------------------------------------------------

const createInviteSchema = z.object({
  email: z.string().email("Valid email required"),
  role: z
    .enum(["viewer", "developer", "admin", "owner"])
    .optional()
    .default("developer"),
});

// ---------------------------------------------------------------------------
// Auth helper
// ---------------------------------------------------------------------------

type HonoContext = { get: (key: "user") => AuthUser | undefined };

function getAuthUser(c: HonoContext): AuthUser | null {
  const user = c.get("user");
  return user?.id ? user : null;
}

// ---------------------------------------------------------------------------
// Route factory
// ---------------------------------------------------------------------------

export function inviteRoutes(
  store: InviteStore,
  userStore: InviteUserStore,
  orgStore: InviteOrgStore,
): Hono<{ Variables: AuthVariables }> {
  const app = new Hono<{ Variables: AuthVariables }>();

  // --- GET /api/invites/:token --- (Public — no auth required)
  app.get("/api/invites/:token", async (c) => {
    const token = c.req.param("token");
    const invite = await store.getInviteByToken(token);
    if (!invite) {
      return c.json({ error: "Invite not found or expired" }, 404);
    }

    const org = await orgStore.getOrg(invite.orgId);
    const inviter = await userStore.getUserById(invite.invitedBy);

    return c.json({
      orgName: org?.name ?? "Unknown",
      orgSlug: org?.slug ?? "",
      role: invite.role,
      inviterName: inviter?.name ?? "Unknown",
      email: invite.email,
    });
  });

  // --- POST /api/invites/:token/accept --- (Auth required)
  app.post("/api/invites/:token/accept", async (c) => {
    const user = getAuthUser(c);
    if (!user) {
      return c.json({ error: "Not authenticated" }, 401);
    }

    const token = c.req.param("token");
    const invite = await store.getInviteByToken(token);
    if (!invite) {
      return c.json({ error: "Invite not found or expired" }, 404);
    }

    // Verify the authenticated user's email matches the invite
    if (user.email.toLowerCase() !== invite.email.toLowerCase()) {
      return c.json({ error: "This invite is for a different email address" }, 403);
    }

    // Check if already a member
    const existing = await orgStore.getMember(invite.orgId, user.id);
    if (existing) {
      // Accept the invite anyway to mark it used, but don't duplicate membership
      await store.acceptInvite(token);
      return c.json({ ok: true, orgId: invite.orgId });
    }

    // Add as org member
    await orgStore.addMember({
      orgId: invite.orgId,
      userId: user.id,
      role: invite.role as Role,
    });

    // Mark invite as accepted
    await store.acceptInvite(token);

    return c.json({ ok: true, orgId: invite.orgId });
  });

  // --- POST /api/orgs/:id/invites --- (Auth + admin required)
  app.post("/api/orgs/:id/invites", async (c) => {
    const user = getAuthUser(c);
    if (!user) {
      return c.json({ error: "Not authenticated" }, 401);
    }

    const orgId = c.req.param("id");

    // Check caller is admin or owner
    const callerMembership = await orgStore.getMember(orgId, user.id);
    if (!callerMembership || !hasMinRole(user.role, "admin")) {
      return c.json({ error: "Requires at least 'admin' role" }, 403);
    }

    const body = await c.req.json();
    const parsed = createInviteSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
        400,
      );
    }

    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const invite = await store.createInvite({
      orgId,
      email: parsed.data.email,
      role: parsed.data.role,
      invitedBy: user.id,
      token,
      expiresAt,
    });

    return c.json(
      {
        id: invite.id,
        token: invite.token,
        email: invite.email,
        role: invite.role,
        expiresAt: invite.expiresAt,
      },
      201,
    );
  });

  // --- GET /api/orgs/:id/invites --- (Auth + member required)
  app.get("/api/orgs/:id/invites", async (c) => {
    const user = getAuthUser(c);
    if (!user) {
      return c.json({ error: "Not authenticated" }, 401);
    }

    const orgId = c.req.param("id");

    // Verify caller is a member
    const membership = await orgStore.getMember(orgId, user.id);
    if (!membership) {
      return c.json({ error: "Organization not found" }, 404);
    }

    const inviteList = await store.listInvites(orgId);
    return c.json(inviteList);
  });

  // --- DELETE /api/orgs/:id/invites/:inviteId --- (Auth + admin required)
  app.delete("/api/orgs/:id/invites/:inviteId", async (c) => {
    const user = getAuthUser(c);
    if (!user) {
      return c.json({ error: "Not authenticated" }, 401);
    }

    const orgId = c.req.param("id");

    // Check caller is admin or owner
    const callerMembership = await orgStore.getMember(orgId, user.id);
    if (!callerMembership || !hasMinRole(user.role, "admin")) {
      return c.json({ error: "Requires at least 'admin' role" }, 403);
    }

    const inviteId = c.req.param("inviteId");
    const deleted = await store.deleteInvite(inviteId);
    if (!deleted) {
      return c.json({ error: "Invite not found" }, 404);
    }

    return c.json({ ok: true });
  });

  return app;
}
