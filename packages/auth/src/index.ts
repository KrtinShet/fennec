import { betterAuth } from "better-auth";
import { bearer } from "better-auth/plugins";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import type { DB } from "@fennec/db";

export function createAuth(db: DB) {
  return betterAuth({
    baseURL: process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL,
    basePath: "/api/auth",
    secret: process.env.BETTER_AUTH_SECRET,
    trustedOrigins: [
      process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:8888",
    ],
    database: drizzleAdapter(db, {
      provider: "pg",
    }),
    session: {
      expiresIn: 60 * 60 * 24 * 60, // 60 days
      updateAge: 60 * 60 * 24, // 1 day
    },
    emailAndPassword: {
      enabled: true,
    },
    socialProviders: {
      github: {
        clientId: process.env.GITHUB_CLIENT_ID!,
        clientSecret: process.env.GITHUB_CLIENT_SECRET!,
        scope: ["user:email", "read:user"],
      },
    },
    plugins: [bearer()],
  });
}

export type Auth = ReturnType<typeof createAuth>;
export type Session = Auth["$Infer"]["Session"]["session"];
export type User = Auth["$Infer"]["Session"]["user"];

export {
  issueToken,
  validateToken,
  revokeToken,
  refreshDaemonToken,
} from "./token-service";
export type { IssueTokenParams } from "./token-service";
export {
  TokenInvalidError,
  TokenExpiredError,
  TokenRevokedError,
} from "./errors";
export { getPrivateKey, getPublicKey } from "./keys";
export {
  issueSessionJWT,
  verifyJWT,
  jwtRemainingTTLFraction,
  issueRefreshToken,
  JWT_TTL_SECONDS,
} from "./jwt";
export type { SessionJWTClaims } from "./jwt";
