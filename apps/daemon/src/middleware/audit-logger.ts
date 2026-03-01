import { createMiddleware } from "hono/factory";
import type { Logger } from "../logger.js";

/**
 * Audit trail middleware — logs every API request with method, path, status, and duration.
 * For mutating operations (POST/PATCH/DELETE), extracts key fields from the request body.
 * Skips health checks and WebSocket upgrades to avoid log noise.
 */
export function auditLogger(log: Logger) {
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

    const entry: Record<string, unknown> = {
      method,
      path,
      status,
      duration,
    };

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
  });
}

/**
 * Extract only the audit-relevant fields from a request body.
 * Never logs sensitive data — only IDs, names, titles, statuses, and actions.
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

  return fields;
}
