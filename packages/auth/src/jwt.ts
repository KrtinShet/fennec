import crypto from "node:crypto";
import type { DB } from "@fennec/db";
import { tokens } from "@fennec/db";
import type { TokenScope, TokenPayload } from "@fennec/types";
import { getPrivateKey, getPublicKey } from "./keys";
import { TokenInvalidError, TokenExpiredError } from "./errors";

// ─── Helpers ─────────────────────────────────────────────────

function base64UrlEncode(buf: Buffer): string {
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlDecode(str: string): Buffer {
  let s = str.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4 !== 0) s += "=";
  return Buffer.from(s, "base64");
}

// ─── Session JWT (RS256, stateless) ──────────────────────────

const JWT_TTL_SECONDS = 3600; // 1 hour

export interface SessionJWTClaims {
  sub: string;
  wid?: string;
  scope: string;
  iss: "fennec";
  aud: "fennec-api";
  iat: number;
  exp: number;
}

export function issueSessionJWT(
  userId: string,
  workspaceId: string | undefined,
  scopes: TokenScope[],
): string {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  const payload: SessionJWTClaims = {
    sub: userId,
    wid: workspaceId,
    scope: scopes.join(" "),
    iss: "fennec",
    aud: "fennec-api",
    iat: now,
    exp: now + JWT_TTL_SECONDS,
  };

  const headerB64 = base64UrlEncode(Buffer.from(JSON.stringify(header)));
  const payloadB64 = base64UrlEncode(Buffer.from(JSON.stringify(payload)));
  const signingInput = `${headerB64}.${payloadB64}`;

  const signature = crypto.sign(
    "sha256",
    Buffer.from(signingInput),
    getPrivateKey(),
  );

  return `${signingInput}.${base64UrlEncode(signature)}`;
}

export function verifyJWT(token: string): SessionJWTClaims {
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new TokenInvalidError("Malformed JWT");
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const signingInput = `${headerB64}.${payloadB64}`;

  // Verify header
  let header: { alg?: string };
  try {
    header = JSON.parse(base64UrlDecode(headerB64).toString("utf-8"));
  } catch {
    throw new TokenInvalidError("Invalid JWT header");
  }
  if (header.alg !== "RS256") {
    throw new TokenInvalidError(`Unsupported algorithm: ${header.alg}`);
  }

  // Verify signature
  const signatureValid = crypto.verify(
    "sha256",
    Buffer.from(signingInput),
    getPublicKey(),
    base64UrlDecode(signatureB64),
  );
  if (!signatureValid) {
    throw new TokenInvalidError("Invalid JWT signature");
  }

  // Parse payload
  let payload: SessionJWTClaims;
  try {
    payload = JSON.parse(base64UrlDecode(payloadB64).toString("utf-8"));
  } catch {
    throw new TokenInvalidError("Invalid JWT payload");
  }

  // Validate claims
  if (payload.iss !== "fennec") {
    throw new TokenInvalidError("Invalid JWT issuer");
  }

  const now = Math.floor(Date.now() / 1000);
  if (payload.exp <= now) {
    throw new TokenExpiredError();
  }

  return payload;
}

/** Returns remaining TTL as a fraction of original TTL (0..1) */
export function jwtRemainingTTLFraction(claims: SessionJWTClaims): number {
  const now = Math.floor(Date.now() / 1000);
  const total = claims.exp - claims.iat;
  const remaining = claims.exp - now;
  if (total <= 0) return 0;
  return Math.max(0, remaining / total);
}

// ─── Refresh Token ───────────────────────────────────────────

const REFRESH_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export async function issueRefreshToken(
  db: DB,
  userId: string,
  workspaceId?: string,
): Promise<{ refreshToken: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const hash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + REFRESH_TTL_SECONDS * 1000);

  await db.insert(tokens).values({
    userId,
    workspaceId: workspaceId ?? null,
    type: "session",
    hash,
    scopes: ["user:read", "user:write", "workspace:read"],
    expiresAt,
  });

  return { refreshToken: rawToken, expiresAt };
}

export { JWT_TTL_SECONDS };
