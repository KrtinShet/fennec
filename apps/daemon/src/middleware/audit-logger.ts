import { createMiddleware } from "hono/factory";
import type { Logger } from "../logger.js";
import type { AuthUser } from "./auth-context.js";
import type { AuditStore } from "../routes/audit.js";

/** Fields that must never appear in logged request bodies. */
const SENSITIVE_KEYS = new Set([
  "password",
  "passwordHash",
  "password_hash",
  "token",
  "secret",
  "apiKey",
  "api_key",
  "authorization",
  "accessToken",
  "access_token",
  "refreshToken",
  "refresh_token",
  "jwtSecret",
  "jwt_secret",
  "keyHash",
  "key_hash",
  "creditCard",
  "credit_card",
  "ssn",
]);

/**
 * Audit trail middleware — logs every API request with method, path, status, and duration.
 * When auth context is available, includes userId, orgId, role, and email.
 * For mutating operations (POST/PATCH/DELETE), extracts key fields from the request body.
 * Skips health checks and WebSocket upgrades to avoid log noise.
 *
 * If an `AuditStore` is provided, persists structured audit records to the database.
 */
export function auditLogger(log: Logger, auditStore?: AuditStore) {
  const audit = log.child({ component: "audit" });

  return createMiddleware(async (c, next) => {
    const method = c.req.method;
    const path = c.req.path;

    // Skip noisy endpoints
    if (path === "/api/health" || path.startsWith("/ws/")) {
      await next();
      return;
    }

    const start = Date.now();

    // Extract key fields from mutating request bodies
    let bodyMeta: Record<string, unknown> | undefined;
    if (method === "POST" || method === "PATCH") {
      try {
        const cloned = c.req.raw.clone();
        const body = await cloned.json() as Record<string, unknown>;
        bodyMeta = extractAuditFields(path, body);
      } catch {
        // Body not JSON or empty — skip
      }
    }

    await next();

    const duration = Date.now() - start;
    const status = c.res.status;

    // Extract auth context if available
    const user = c.get("user") as AuthUser | undefined;

    const entry: Record<string, unknown> = {
      method,
      path,
      status,
      duration,
    };

    if (user) {
      entry["userId"] = user.id;
      entry["orgId"] = user.orgId;
      entry["role"] = user.role;
      entry["email"] = user.email;
    }

    if (bodyMeta) {
      entry["body"] = bodyMeta;
    }

    // Use appropriate log level based on status
    if (status >= 500) {
      audit.error(entry, "request");
    } else if (status >= 400) {
      audit.warn(entry, "request");
    } else {
      audit.info(entry, "request");
    }

    // Persist to audit store if available
    if (auditStore) {
      const { resourceType, resourceId } = extractResource(path);
      try {
        void auditStore.createAuditLog({
          userId: user?.id ?? null,
          orgId: user?.orgId ?? null,
          email: user?.email ?? null,
          role: user?.role ?? null,
          action: method,
          path,
          resourceType,
          resourceId,
          requestBody: bodyMeta ?? null,
          responseStatus: status,
          ipAddress: c.req.header("x-forwarded-for") ?? c.req.header("x-real-ip") ?? null,
          durationMs: duration,
        });
      } catch {
        // Never let audit persistence failures affect request handling
      }
    }
  });
}

/**
 * Extract only the audit-relevant fields from a request body.
 * Strips sensitive data — passwords, tokens, secrets, etc.
 */
function extractAuditFields(
  path: string,
  body: Record<string, unknown>,
): Record<string, unknown> {
  const fields: Record<string, unknown> = {};

  // Always extract IDs and names
  for (const key of ["projectId", "taskId", "ideaId", "proposalId", "missionId", "groupId", "sessionId"]) {
    if (body[key] !== undefined) fields[key] = body[key];
  }

  // Extract titles and names
  for (const key of ["title", "name", "intent", "status", "priority", "strategy", "format", "type"]) {
    if (body[key] !== undefined) fields[key] = body[key];
  }

  // For task execution, note the plugin overrides
  if (path.includes("/execute")) {
    for (const key of ["agentPlugin", "runtimePlugin", "workspacePlugin"]) {
      if (body[key] !== undefined) fields[key] = body[key];
    }
  }

  // For chat messages, log the message length not content
  if (body["message"] !== undefined) {
    fields["messageLength"] = String(body["message"]).length;
  }

  // For decisions, log rationale presence
  if (body["rationale"] !== undefined) {
    fields["hasRationale"] = true;
  }

  // Strip any sensitive fields that might have slipped through
  for (const key of Object.keys(fields)) {
    if (SENSITIVE_KEYS.has(key)) {
      delete fields[key];
    }
  }

  return fields;
}

/**
 * Extract resource type and ID from a URL path.
 * e.g., /api/tasks/abc-123 → { resourceType: "tasks", resourceId: "abc-123" }
 * e.g., /api/projects/p1/decompose → { resourceType: "projects", resourceId: "p1" }
 */
function extractResource(path: string): { resourceType: string | null; resourceId: string | null } {
  // Match /api/<resource>/<id> patterns
  const match = path.match(/^\/api\/([a-z-]+)\/([^/]+)/);
  if (match) {
    return { resourceType: match[1] ?? null, resourceId: match[2] ?? null };
  }

  // Match /api/<resource> (no id)
  const collectionMatch = path.match(/^\/api\/([a-z-]+)$/);
  if (collectionMatch) {
    return { resourceType: collectionMatch[1] ?? null, resourceId: null };
  }

  return { resourceType: null, resourceId: null };
}
