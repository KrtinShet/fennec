import { describe, it, expect } from "vitest";
import { Hono } from "hono";
import { SignJWT } from "jose";
import { authMiddleware } from "./auth.js";
import { requireRole } from "./rbac.js";
import { roleLevel, hasMinRole, ROLE_HIERARCHY } from "./auth-context.js";
import type { DaemonConfig } from "../config.js";
import type { AuthUser } from "./auth-context.js";

// --- Helpers ---

function makeConfig(overrides: Partial<DaemonConfig> = {}): DaemonConfig {
  return {
    port: 4567,
    dataDir: "/tmp/fennec-test",
    logLevel: "info",
    databaseUrl: "",
    auth: { mode: "local", ...overrides.auth },
    scheduler: { intervalMs: 10_000 },
    plugins: {},
    ...overrides,
  } as DaemonConfig;
}

const JWT_SECRET = "test-secret-key-for-unit-tests-only";

async function signJwt(
  claims: Record<string, unknown>,
  secret: string = JWT_SECRET,
) {
  const key = new TextEncoder().encode(secret);
  return new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256" })
    .setSubject((claims["sub"] as string) ?? "user-1")
    .setExpirationTime("1h")
    .sign(key);
}

function createApp(config: DaemonConfig) {
  const app = new Hono();
  app.use("/*", authMiddleware(config));
  // Echo route to verify user context
  app.get("/api/test", (c) => {
    const user = c.get("user") as AuthUser | undefined;
    return c.json({ ok: true, user: user ?? null });
  });
  app.get("/api/health", (c) => c.json({ status: "ok" }));
  return app;
}

// --- Local mode ---

describe("authMiddleware — local mode", () => {
  const config = makeConfig({ auth: { mode: "local" } });
  const app = createApp(config);

  it("passes requests through with no auth header", async () => {
    const res = await app.request("/api/test");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
  });

  it("still allows /api/health", async () => {
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
  });
});

// --- API-key mode ---

describe("authMiddleware — api-key mode", () => {
  const config = makeConfig({
    apiKey: "my-secret-key",
    auth: { mode: "api-key" },
  });
  const app = createApp(config);

  it("rejects requests without Authorization header", async () => {
    const res = await app.request("/api/test");
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.code).toBe("UNAUTHORIZED");
  });

  it("rejects requests with wrong API key", async () => {
    const res = await app.request("/api/test", {
      headers: { Authorization: "Bearer wrong-key" },
    });
    expect(res.status).toBe(401);
  });

  it("passes requests with correct API key", async () => {
    const res = await app.request("/api/test", {
      headers: { Authorization: "Bearer my-secret-key" },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
  });

  it("passes through when no apiKey is configured", async () => {
    const noKeyConfig = makeConfig({ auth: { mode: "api-key" } });
    const noKeyApp = createApp(noKeyConfig);
    const res = await noKeyApp.request("/api/test");
    expect(res.status).toBe(200);
  });

  it("health endpoint bypasses auth", async () => {
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
  });
});

// --- JWT mode ---

describe("authMiddleware — jwt mode", () => {
  const config = makeConfig({
    auth: { mode: "jwt", jwtSecret: JWT_SECRET },
  });
  const app = createApp(config);

  it("rejects requests without a token", async () => {
    const res = await app.request("/api/test");
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.code).toBe("UNAUTHORIZED");
  });

  it("rejects requests with an invalid token", async () => {
    const res = await app.request("/api/test", {
      headers: { Authorization: "Bearer invalid.jwt.token" },
    });
    expect(res.status).toBe(401);
  });

  it("rejects requests with token signed by wrong secret", async () => {
    const badToken = await signJwt(
      { sub: "user-1", email: "a@b.com", role: "admin" },
      "wrong-secret",
    );
    const res = await app.request("/api/test", {
      headers: { Authorization: `Bearer ${badToken}` },
    });
    expect(res.status).toBe(401);
  });

  it("accepts valid JWT and sets user context", async () => {
    const token = await signJwt({
      sub: "user-42",
      email: "dev@fennec.ai",
      org_id: "org-1",
      role: "admin",
    });
    const res = await app.request("/api/test", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.user).toEqual({
      id: "user-42",
      email: "dev@fennec.ai",
      orgId: "org-1",
      role: "admin",
    });
  });

  it("defaults unknown role to viewer", async () => {
    const token = await signJwt({
      sub: "user-1",
      email: "a@b.com",
      role: "superadmin",
    });
    const res = await app.request("/api/test", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.user.role).toBe("viewer");
  });

  it("uses defaultOrg when org_id claim is missing", async () => {
    const configWithOrg = makeConfig({
      auth: { mode: "jwt", jwtSecret: JWT_SECRET, defaultOrg: "default-org" },
    });
    const appWithOrg = createApp(configWithOrg);
    const token = await signJwt({ sub: "user-1", email: "a@b.com", role: "developer" });
    const res = await appWithOrg.request("/api/test", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.user.orgId).toBe("default-org");
  });

  it("extracts JWT from ?token= query param (WebSocket support)", async () => {
    const token = await signJwt({
      sub: "ws-user",
      email: "ws@fennec.ai",
      org_id: "org-ws",
      role: "developer",
    });
    const res = await app.request(`/api/test?token=${token}`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.user.id).toBe("ws-user");
    expect(body.user.role).toBe("developer");
  });

  it("prefers Authorization header over query param", async () => {
    const headerToken = await signJwt({
      sub: "header-user",
      email: "h@b.com",
      org_id: "org-h",
      role: "admin",
    });
    const queryToken = await signJwt({
      sub: "query-user",
      email: "q@b.com",
      org_id: "org-q",
      role: "viewer",
    });
    const res = await app.request(`/api/test?token=${queryToken}`, {
      headers: { Authorization: `Bearer ${headerToken}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.user.id).toBe("header-user");
  });

  it("returns 500 when jwtSecret is not configured", async () => {
    const badConfig = makeConfig({ auth: { mode: "jwt" } });
    const badApp = createApp(badConfig);
    const res = await badApp.request("/api/test", {
      headers: { Authorization: "Bearer anything" },
    });
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.code).toBe("SERVER_MISCONFIGURED");
  });

  it("health endpoint bypasses JWT auth", async () => {
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
  });
});

// --- RBAC middleware ---

describe("requireRole", () => {
  const config = makeConfig({
    auth: { mode: "jwt", jwtSecret: JWT_SECRET },
  });

  function createRbacApp(minimumRole: "viewer" | "developer" | "admin" | "owner") {
    const app = new Hono();
    app.use("/*", authMiddleware(config));
    app.use("/api/protected/*", requireRole(minimumRole));
    app.get("/api/protected/resource", (c) => c.json({ ok: true }));
    return app;
  }

  it("allows owner to access admin-required endpoint", async () => {
    const token = await signJwt({ sub: "u1", email: "a@b.com", org_id: "o1", role: "owner" });
    const app = createRbacApp("admin");
    const res = await app.request("/api/protected/resource", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
  });

  it("allows admin to access admin-required endpoint", async () => {
    const token = await signJwt({ sub: "u1", email: "a@b.com", org_id: "o1", role: "admin" });
    const app = createRbacApp("admin");
    const res = await app.request("/api/protected/resource", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
  });

  it("blocks developer from admin-required endpoint", async () => {
    const token = await signJwt({ sub: "u1", email: "a@b.com", org_id: "o1", role: "developer" });
    const app = createRbacApp("admin");
    const res = await app.request("/api/protected/resource", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.code).toBe("FORBIDDEN");
  });

  it("blocks viewer from developer-required endpoint", async () => {
    const token = await signJwt({ sub: "u1", email: "a@b.com", org_id: "o1", role: "viewer" });
    const app = createRbacApp("developer");
    const res = await app.request("/api/protected/resource", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(403);
  });

  it("passes through when no user is set (local/api-key mode)", async () => {
    const localConfig = makeConfig({ auth: { mode: "local" } });
    const app = new Hono();
    app.use("/*", authMiddleware(localConfig));
    app.use("/api/protected/*", requireRole("admin"));
    app.get("/api/protected/resource", (c) => c.json({ ok: true }));
    const res = await app.request("/api/protected/resource");
    expect(res.status).toBe(200);
  });
});

// --- Role hierarchy utilities ---

describe("roleLevel", () => {
  it("returns correct levels", () => {
    expect(roleLevel("viewer")).toBe(0);
    expect(roleLevel("developer")).toBe(1);
    expect(roleLevel("admin")).toBe(2);
    expect(roleLevel("owner")).toBe(3);
  });
});

describe("hasMinRole", () => {
  it("owner meets all requirements", () => {
    for (const role of ROLE_HIERARCHY) {
      expect(hasMinRole("owner", role)).toBe(true);
    }
  });

  it("viewer only meets viewer requirement", () => {
    expect(hasMinRole("viewer", "viewer")).toBe(true);
    expect(hasMinRole("viewer", "developer")).toBe(false);
    expect(hasMinRole("viewer", "admin")).toBe(false);
    expect(hasMinRole("viewer", "owner")).toBe(false);
  });

  it("developer meets viewer and developer requirements", () => {
    expect(hasMinRole("developer", "viewer")).toBe(true);
    expect(hasMinRole("developer", "developer")).toBe(true);
    expect(hasMinRole("developer", "admin")).toBe(false);
  });
});
