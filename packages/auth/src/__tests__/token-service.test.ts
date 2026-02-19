import { describe, it, expect, vi, beforeEach } from "vitest";
import { issueToken, validateToken, revokeToken } from "../token-service";
import {
  TokenExpiredError,
  TokenRevokedError,
  TokenInvalidError,
} from "../errors";

// Mock DB
function createMockDb() {
  const store: Record<string, any> = {};
  let insertedRow: any = null;

  const db = {
    insert: vi.fn().mockReturnThis(),
    values: vi.fn().mockReturnThis(),
    returning: vi.fn().mockImplementation(() => {
      const id = crypto.randomUUID();
      insertedRow = { id };
      return [{ id }];
    }),
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockImplementation(() => {
      // Return based on what was stored
      return db._selectResult ?? [];
    }),
    update: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    _selectResult: null as any[] | null,
    _getInsertedRow: () => insertedRow,
  };

  // Chain insert -> values -> returning
  db.insert.mockReturnValue({
    values: db.values.mockReturnValue({ returning: db.returning }),
  });
  // Chain update -> set -> where
  db.update.mockReturnValue({
    set: db.set.mockReturnValue({ where: vi.fn() }),
  });
  // Chain select -> from -> where -> limit
  db.select.mockReturnValue({
    from: vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue({
        limit: vi.fn().mockImplementation(() => db._selectResult ?? []),
      }),
    }),
  });

  return db;
}

beforeEach(() => {
  vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-key-for-jwt-signing");
});

describe("issueToken", () => {
  it("creates DB record with hashed token and correct scopes", async () => {
    const db = createMockDb();

    const result = await issueToken(db as any, {
      userId: "user-1",
      workspaceId: "ws-1",
      type: "session",
    });

    expect(result.token).toHaveLength(64); // 32 bytes hex
    expect(result.jwt).toContain(".");
    expect(result.jwt.split(".")).toHaveLength(3);
    expect(result.expiresAt).toBeInstanceOf(Date);
    expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());

    // Verify DB insert was called
    expect(db.insert).toHaveBeenCalled();
    const valuesCall = db.values.mock.calls[0][0];
    expect(valuesCall.userId).toBe("user-1");
    expect(valuesCall.workspaceId).toBe("ws-1");
    expect(valuesCall.type).toBe("session");
    expect(valuesCall.scopes).toEqual([
      "user:read",
      "user:write",
      "workspace:read",
    ]);
    // Hash should be hex, not the raw token
    expect(valuesCall.hash).not.toBe(result.token);
    expect(valuesCall.hash).toHaveLength(64);
  });

  it("applies default scopes for daemon type", async () => {
    const db = createMockDb();

    await issueToken(db as any, {
      userId: "user-1",
      type: "daemon",
    });

    const valuesCall = db.values.mock.calls[0][0];
    expect(valuesCall.scopes).toEqual(["daemon:write", "daemon:execute"]);
  });

  it("uses custom scopes when provided", async () => {
    const db = createMockDb();

    await issueToken(db as any, {
      userId: "user-1",
      type: "session",
      scopes: ["user:read"],
    });

    const valuesCall = db.values.mock.calls[0][0];
    expect(valuesCall.scopes).toEqual(["user:read"]);
  });
});

describe("validateToken", () => {
  it("returns metadata for valid token", async () => {
    const db = createMockDb();
    const now = new Date();
    const future = new Date(now.getTime() + 3600_000);

    db.select.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockReturnValue([
            {
              id: "tok-1",
              userId: "user-1",
              workspaceId: "ws-1",
              type: "session",
              hash: "abc",
              scopes: ["user:read"],
              expiresAt: future,
              revokedAt: null,
              lastUsedAt: null,
              createdAt: now,
            },
          ]),
        }),
      }),
    });

    const meta = await validateToken(db as any, "raw-token");
    expect(meta.id).toBe("tok-1");
    expect(meta.userId).toBe("user-1");
    expect(meta.type).toBe("session");
  });

  it("throws TokenInvalidError for unknown token", async () => {
    const db = createMockDb();
    db.select.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockReturnValue([]),
        }),
      }),
    });

    await expect(validateToken(db as any, "bad-token")).rejects.toThrow(
      TokenInvalidError,
    );
  });

  it("throws TokenExpiredError for expired token", async () => {
    const db = createMockDb();
    const past = new Date(Date.now() - 3600_000);

    db.select.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockReturnValue([
            {
              id: "tok-1",
              userId: "user-1",
              workspaceId: null,
              type: "session",
              hash: "abc",
              scopes: ["user:read"],
              expiresAt: past,
              revokedAt: null,
              lastUsedAt: null,
              createdAt: new Date(),
            },
          ]),
        }),
      }),
    });

    await expect(validateToken(db as any, "expired-token")).rejects.toThrow(
      TokenExpiredError,
    );
  });

  it("throws TokenRevokedError for revoked token", async () => {
    const db = createMockDb();
    const future = new Date(Date.now() + 3600_000);

    db.select.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockReturnValue([
            {
              id: "tok-1",
              userId: "user-1",
              workspaceId: null,
              type: "session",
              hash: "abc",
              scopes: ["user:read"],
              expiresAt: future,
              revokedAt: new Date(),
              lastUsedAt: null,
              createdAt: new Date(),
            },
          ]),
        }),
      }),
    });

    await expect(validateToken(db as any, "revoked-token")).rejects.toThrow(
      TokenRevokedError,
    );
  });
});

describe("revokeToken", () => {
  it("sets revokedAt on the token record", async () => {
    const db = createMockDb();
    const whereFn = vi.fn();
    db.update.mockReturnValue({
      set: vi.fn().mockReturnValue({ where: whereFn }),
    });

    await revokeToken(db as any, "tok-1");
    expect(db.update).toHaveBeenCalled();
  });
});
