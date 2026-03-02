import { Hono } from "hono";
import type { AuthUser, AuthVariables } from "../middleware/auth-context.js";
import { requireRole } from "../middleware/rbac.js";

export interface AuditRecord {
  id: string;
  userId: string | null;
  orgId: string | null;
  email: string | null;
  role: string | null;
  action: string;
  path: string;
  resourceType: string | null;
  resourceId: string | null;
  requestBody: Record<string, unknown> | null;
  responseStatus: number;
  ipAddress: string | null;
  durationMs: number | null;
  createdAt: string;
}

export interface AuditLogFilter {
  orgId?: string;
  userId?: string;
  action?: string;
  resourceType?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
  offset?: number;
}

export interface AuditStore {
  createAuditLog(data: Omit<AuditRecord, "id" | "createdAt">): Promise<void>;
  listAuditLogs(
    filter: AuditLogFilter,
  ): Promise<{ items: AuditRecord[]; total: number }>;
}

/**
 * Audit log routes — GET /api/audit
 * Accessible only by admin+ role. Results scoped to the caller's org.
 */
export function auditRoutes(store: AuditStore) {
  const app = new Hono<{ Variables: AuthVariables }>();

  // Enforce admin+ for all audit routes
  app.use("/api/audit", requireRole("admin"));

  app.get("/api/audit", async (c) => {
    const user = c.get("user") as AuthUser | undefined;

    if (!user) {
      return c.json(
        { error: "Authentication required", code: "UNAUTHORIZED", status: 401 },
        401,
      );
    }

    const filter: AuditLogFilter = {
      orgId: user.orgId,
    };

    const userId = c.req.query("userId");
    if (userId) filter.userId = userId;

    const action = c.req.query("action");
    if (action) filter.action = action;

    const resourceType = c.req.query("resourceType");
    if (resourceType) filter.resourceType = resourceType;

    const startDate = c.req.query("startDate");
    if (startDate) filter.startDate = startDate;

    const endDate = c.req.query("endDate");
    if (endDate) filter.endDate = endDate;

    const limit = c.req.query("limit");
    if (limit) filter.limit = Math.min(parseInt(limit, 10) || 50, 200);

    const offset = c.req.query("offset");
    if (offset) filter.offset = parseInt(offset, 10) || 0;

    const result = await store.listAuditLogs(filter);

    return c.json({
      items: result.items,
      total: result.total,
      limit: filter.limit ?? 50,
      offset: filter.offset ?? 0,
    });
  });

  return app;
}
