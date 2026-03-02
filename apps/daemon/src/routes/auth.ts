import { Hono } from "hono";
import { z } from "zod";
import { SignJWT } from "jose";
import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Role, AuthVariables } from "../middleware/auth-context.js";

const scryptAsync = promisify(scrypt);

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface UserRecord {
  id: string;
  email: string;
  name: string | null;
  passwordHash: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MembershipRecord {
  orgId: string;
  role: Role;
}

export interface UserStore {
  getUserByEmail(email: string): Promise<UserRecord | null>;
  getUserById(id: string): Promise<UserRecord | null>;
  createUser(data: { email: string; name?: string; passwordHash: string }): Promise<UserRecord>;
  getMemberships(userId: string): Promise<MembershipRecord[]>;
}

// ---------------------------------------------------------------------------
// Validation schemas
// ---------------------------------------------------------------------------

const registerSchema = z.object({
  email: z.string().min(1, "email is required").email("invalid email"),
  password: z.string().min(8, "password must be at least 8 characters"),
  name: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().min(1, "email is required"),
  password: z.string().min(1, "password is required"),
});

const refreshSchema = z.object({
  token: z.string().min(1, "token is required"),
});

// ---------------------------------------------------------------------------
// Password helpers
// ---------------------------------------------------------------------------

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  const storedBuf = Buffer.from(hash, "hex");
  return timingSafeEqual(derived, storedBuf);
}

// ---------------------------------------------------------------------------
// JWT helpers
// ---------------------------------------------------------------------------

interface JwtConfig {
  jwtSecret: string;
  accessExpiresIn?: string;
  refreshExpiresIn?: string;
}

async function signTokens(
  user: UserRecord,
  membership: MembershipRecord | undefined,
  config: JwtConfig,
): Promise<{ accessToken: string; refreshToken: string }> {
  const key = new TextEncoder().encode(config.jwtSecret);

  const claims: Record<string, unknown> = {
    email: user.email,
    org_id: membership?.orgId ?? "",
    role: membership?.role ?? "viewer",
  };

  const accessToken = await new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(config.accessExpiresIn ?? "1h")
    .sign(key);

  const refreshToken = await new SignJWT({ type: "refresh" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(config.refreshExpiresIn ?? "7d")
    .sign(key);

  return { accessToken, refreshToken };
}

// ---------------------------------------------------------------------------
// Route factory
// ---------------------------------------------------------------------------

export function authRoutes(store: UserStore, jwtConfig: JwtConfig): Hono<{ Variables: AuthVariables }> {
  const app = new Hono<{ Variables: AuthVariables }>();

  // --- POST /api/auth/register ---
  app.post("/api/auth/register", async (c) => {
    const body = await c.req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
        400,
      );
    }

    const existing = await store.getUserByEmail(parsed.data.email);
    if (existing) {
      return c.json({ error: "Email already registered" }, 409);
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await store.createUser({
      email: parsed.data.email,
      name: parsed.data.name,
      passwordHash,
    });

    const memberships = await store.getMemberships(user.id);
    const { accessToken, refreshToken } = await signTokens(
      user,
      memberships[0],
      jwtConfig,
    );

    const membership = memberships[0];
    return c.json(
      {
        token: accessToken,
        refreshToken,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          orgId: membership?.orgId,
          role: membership?.role,
        },
      },
      201,
    );
  });

  // --- POST /api/auth/login ---
  app.post("/api/auth/login", async (c) => {
    const body = await c.req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
        400,
      );
    }

    const user = await store.getUserByEmail(parsed.data.email);
    if (!user || !user.passwordHash) {
      return c.json({ error: "Invalid email or password" }, 401);
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return c.json({ error: "Invalid email or password" }, 401);
    }

    const memberships = await store.getMemberships(user.id);
    const { accessToken, refreshToken } = await signTokens(
      user,
      memberships[0],
      jwtConfig,
    );

    const membership = memberships[0];
    return c.json({
      token: accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        orgId: membership?.orgId,
        role: membership?.role,
      },
    });
  });

  // --- POST /api/auth/refresh ---
  app.post("/api/auth/refresh", async (c) => {
    const body = await c.req.json();
    const parsed = refreshSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
        400,
      );
    }

    const { jwtVerify } = await import("jose");
    const key = new TextEncoder().encode(jwtConfig.jwtSecret);

    try {
      const { payload } = await jwtVerify(parsed.data.token, key);

      if (payload["type"] !== "refresh") {
        return c.json({ error: "Not a refresh token" }, 401);
      }

      const userId = payload.sub;
      if (!userId) {
        return c.json({ error: "Invalid token" }, 401);
      }

      const user = await store.getUserById(userId);
      if (!user) {
        return c.json({ error: "User not found" }, 401);
      }

      const memberships = await store.getMemberships(user.id);
      const { accessToken, refreshToken } = await signTokens(
        user,
        memberships[0],
        jwtConfig,
      );

      return c.json({ token: accessToken, refreshToken });
    } catch {
      return c.json({ error: "Invalid or expired refresh token" }, 401);
    }
  });

  // --- GET /api/auth/me ---
  app.get("/api/auth/me", async (c) => {
    const authUser = c.get("user") as { id: string } | undefined;
    if (!authUser?.id) {
      return c.json({ error: "Not authenticated" }, 401);
    }

    const user = await store.getUserById(authUser.id);
    if (!user) {
      return c.json({ error: "User not found" }, 404);
    }

    const memberships = await store.getMemberships(user.id);

    return c.json({
      id: user.id,
      email: user.email,
      name: user.name,
      orgId: memberships[0]?.orgId ?? "",
      role: memberships[0]?.role ?? "viewer",
      memberships,
    });
  });

  return app;
}

// Export helpers for testing
export { hashPassword, verifyPassword };
