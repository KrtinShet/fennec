import { describe, it, expect, vi, beforeEach } from "vitest";
import { Hono } from "hono";
import { SignJWT } from "jose";
import {
  authRoutes,
  hashPassword,
  verifyPassword,
  type UserStore,
  type UserRecord,
  type MembershipRecord,
} from "./auth.js";

const JWT_SECRET = "test-secret-key-for-signing-tokens";

const USER_1: UserRecord = {
  id: "user-1",
  email: "alice@example.com",
  name: "Alice",
  passwordHash: null, // will be set in beforeEach
  createdAt: "2025-01-01T00:00:00Z",
  updatedAt: "2025-01-01T00:00:00Z",
};

const MEMBERSHIP_1: MembershipRecord = {
  orgId: "org-1",
  role: "owner",
};

let hashedPassword: string;

beforeEach(async () => {
  hashedPassword = await hashPassword("password123");
  USER_1.passwordHash = hashedPassword;
});

function makeStore(overrides?: Partial<UserStore>): UserStore {
  return {
    getUserByEmail: vi.fn().mockResolvedValue(null),
    getUserById: vi.fn().mockResolvedValue(USER_1),
    createUser: vi.fn().mockImplementation(async (data: { email: string; name?: string; passwordHash: string }) => ({
      ...USER_1,
      email: data.email,
      name: data.name ?? null,
      passwordHash: data.passwordHash,
    })),
    getMemberships: vi.fn().mockResolvedValue([MEMBERSHIP_1]),
    ...overrides,
  };
}

function createApp(store: UserStore): Hono {
  return authRoutes(store, { jwtSecret: JWT_SECRET });
}

async function signTestJwt(claims: Record<string, unknown>, sub: string): Promise<string> {
  const key = new TextEncoder().encode(JWT_SECRET);
  return new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(sub)
    .setExpirationTime("1h")
    .sign(key);
}

describe("password hashing", () => {
  it("hashes and verifies a password", async () => {
    const hash = await hashPassword("mypassword");
    expect(hash).toContain(":");
    expect(await verifyPassword("mypassword", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);
  });

  it("returns false for invalid hash format", async () => {
    expect(await verifyPassword("test", "nocolon")).toBe(false);
  });
});

describe("authRoutes", () => {
  describe("POST /api/auth/register", () => {
    it("creates user and returns 201 with tokens", async () => {
      const store = makeStore();
      const app = createApp(store);

      const res = await app.request("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "bob@example.com",
          password: "password123",
          name: "Bob",
        }),
      });

      expect(res.status).toBe(201);
      const body = await res.json() as { user: { id: string; email: string; name: string | null; orgId: string; role: string }; token: string; refreshToken: string };
      expect(body.user.email).toBe("bob@example.com");
      expect(body.user.name).toBe("Bob");
      expect(body.token).toBeTruthy();
      expect(body.refreshToken).toBeTruthy();
      expect(store.createUser).toHaveBeenCalledWith(
        expect.objectContaining({ email: "bob@example.com", name: "Bob" }),
      );
    });

    it("returns 409 when email already exists", async () => {
      const store = makeStore({
        getUserByEmail: vi.fn().mockResolvedValue(USER_1),
      });
      const app = createApp(store);

      const res = await app.request("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "alice@example.com", password: "password123" }),
      });

      expect(res.status).toBe(409);
      const body = await res.json() as { error: string };
      expect(body.error).toContain("already registered");
    });

    it("returns 400 for invalid email", async () => {
      const store = makeStore();
      const app = createApp(store);

      const res = await app.request("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "not-an-email", password: "password123" }),
      });

      expect(res.status).toBe(400);
    });

    it("returns 400 for short password", async () => {
      const store = makeStore();
      const app = createApp(store);

      const res = await app.request("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "bob@example.com", password: "short" }),
      });

      expect(res.status).toBe(400);
      const body = await res.json() as { error: string };
      expect(body.error).toContain("at least 8");
    });

    it("returns 400 when email missing", async () => {
      const store = makeStore();
      const app = createApp(store);

      const res = await app.request("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "password123" }),
      });

      expect(res.status).toBe(400);
    });
  });

  describe("POST /api/auth/login", () => {
    it("returns tokens on valid credentials", async () => {
      const store = makeStore({
        getUserByEmail: vi.fn().mockResolvedValue({ ...USER_1, passwordHash: hashedPassword }),
      });
      const app = createApp(store);

      const res = await app.request("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "alice@example.com", password: "password123" }),
      });

      expect(res.status).toBe(200);
      const body = await res.json() as { token: string; refreshToken: string; user: { id: string } };
      expect(body.token).toBeTruthy();
      expect(body.refreshToken).toBeTruthy();
      expect(body.user).toBeTruthy();
    });

    it("returns 401 for wrong password", async () => {
      const store = makeStore({
        getUserByEmail: vi.fn().mockResolvedValue({ ...USER_1, passwordHash: hashedPassword }),
      });
      const app = createApp(store);

      const res = await app.request("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "alice@example.com", password: "wrongpassword" }),
      });

      expect(res.status).toBe(401);
      const body = await res.json() as { error: string };
      expect(body.error).toContain("Invalid email or password");
    });

    it("returns 401 for non-existent user", async () => {
      const store = makeStore();
      const app = createApp(store);

      const res = await app.request("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "nobody@example.com", password: "password123" }),
      });

      expect(res.status).toBe(401);
    });

    it("returns 401 when user has no password hash", async () => {
      const store = makeStore({
        getUserByEmail: vi.fn().mockResolvedValue({ ...USER_1, passwordHash: null }),
      });
      const app = createApp(store);

      const res = await app.request("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "alice@example.com", password: "password123" }),
      });

      expect(res.status).toBe(401);
    });

    it("returns 400 for missing fields", async () => {
      const store = makeStore();
      const app = createApp(store);

      const res = await app.request("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "alice@example.com" }),
      });

      expect(res.status).toBe(400);
    });
  });

  describe("POST /api/auth/refresh", () => {
    it("returns new tokens for valid refresh token", async () => {
      const store = makeStore();
      const app = createApp(store);

      const key = new TextEncoder().encode(JWT_SECRET);
      const refreshToken = await new SignJWT({ type: "refresh" })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject("user-1")
        .setExpirationTime("7d")
        .sign(key);

      const res = await app.request("/api/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: refreshToken }),
      });

      expect(res.status).toBe(200);
      const body = await res.json() as { token: string; refreshToken: string };
      expect(body.token).toBeTruthy();
      expect(body.refreshToken).toBeTruthy();
    });

    it("returns 401 for non-refresh token type", async () => {
      const store = makeStore();
      const app = createApp(store);

      const token = await signTestJwt({ type: "access" }, "user-1");

      const res = await app.request("/api/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      expect(res.status).toBe(401);
      const body = await res.json() as { error: string };
      expect(body.error).toContain("Not a refresh token");
    });

    it("returns 401 for expired token", async () => {
      const store = makeStore();
      const app = createApp(store);

      const key = new TextEncoder().encode(JWT_SECRET);
      const expiredToken = await new SignJWT({ type: "refresh" })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject("user-1")
        .setExpirationTime("0s")
        .sign(key);

      // Tiny delay to ensure expiration
      await new Promise((r) => setTimeout(r, 10));

      const res = await app.request("/api/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: expiredToken }),
      });

      expect(res.status).toBe(401);
    });

    it("returns 401 when user not found", async () => {
      const store = makeStore({
        getUserById: vi.fn().mockResolvedValue(null),
      });
      const app = createApp(store);

      const key = new TextEncoder().encode(JWT_SECRET);
      const refreshToken = await new SignJWT({ type: "refresh" })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject("deleted-user")
        .setExpirationTime("7d")
        .sign(key);

      const res = await app.request("/api/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: refreshToken }),
      });

      expect(res.status).toBe(401);
      const body = await res.json() as { error: string };
      expect(body.error).toContain("User not found");
    });

    it("returns 400 for missing token", async () => {
      const store = makeStore();
      const app = createApp(store);

      const res = await app.request("/api/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      expect(res.status).toBe(400);
    });
  });

  describe("GET /api/auth/me", () => {
    it("returns user profile when authenticated", async () => {
      const store = makeStore();
      const app = new Hono();

      // Simulate auth middleware setting user on context
      app.use("/*", async (c, next) => {
        c.set("user", { id: "user-1", email: "alice@example.com", orgId: "org-1", role: "owner" });
        return next();
      });
      app.route("", authRoutes(store, { jwtSecret: JWT_SECRET }));

      const res = await app.request("/api/auth/me");
      expect(res.status).toBe(200);

      const body = await res.json() as { id: string; email: string; name: string | null; memberships: MembershipRecord[] };
      expect(body.id).toBe("user-1");
      expect(body.email).toBe("alice@example.com");
      expect(body.memberships).toHaveLength(1);
      expect(body.memberships[0]?.orgId).toBe("org-1");
    });

    it("returns 401 when not authenticated", async () => {
      const store = makeStore();
      const app = createApp(store);

      const res = await app.request("/api/auth/me");
      expect(res.status).toBe(401);
    });

    it("returns 404 when user deleted", async () => {
      const store = makeStore({
        getUserById: vi.fn().mockResolvedValue(null),
      });
      const app = new Hono();
      app.use("/*", async (c, next) => {
        c.set("user", { id: "deleted-user", email: "gone@example.com", orgId: "org-1", role: "owner" });
        return next();
      });
      app.route("", authRoutes(store, { jwtSecret: JWT_SECRET }));

      const res = await app.request("/api/auth/me");
      expect(res.status).toBe(404);
    });
  });
});
