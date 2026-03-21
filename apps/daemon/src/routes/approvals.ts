import { Hono } from "hono";
import { z } from "zod";
import type { ApprovalService } from "../services/approval-service.js";
import type { ApprovalStore, ApprovalStatus, ApprovalType } from "../stores/approval-store.js";

// ── Validation schemas ───────────────────────────────────

const approveSchema = z.object({
  reviewedBy: z.string().min(1, "reviewedBy is required"),
  notes: z.string().optional(),
});

const rejectSchema = z.object({
  reviewedBy: z.string().min(1, "reviewedBy is required"),
  reason: z.string().optional(),
});

const checkSchema = z.object({
  filePaths: z.array(z.string()).min(1, "filePaths must contain at least one path"),
  protectedPatterns: z.array(z.string()).min(1, "protectedPatterns must contain at least one pattern"),
});

// ── Constants ────────────────────────────────────────────

const VALID_STATUSES: ApprovalStatus[] = ["pending", "approved", "rejected"];
const VALID_TYPES: ApprovalType[] = ["file_change", "deployment", "cost", "security", "custom"];

// ── Routes ───────────────────────────────────────────────

export function approvalRoutes(store: ApprovalStore, service: ApprovalService): Hono {
  const app = new Hono();

  // List approvals with optional filters
  app.get("/api/approvals", async (c) => {
    const projectId = c.req.query("projectId");
    const taskId = c.req.query("taskId");
    const status = c.req.query("status") as ApprovalStatus | undefined;
    const type = c.req.query("type") as ApprovalType | undefined;
    const limitParam = c.req.query("limit");
    const offsetParam = c.req.query("offset");

    if (status && !VALID_STATUSES.includes(status)) {
      return c.json({ error: `Invalid status '${status}'. Valid: ${VALID_STATUSES.join(", ")}` }, 400);
    }
    if (type && !VALID_TYPES.includes(type)) {
      return c.json({ error: `Invalid type '${type}'. Valid: ${VALID_TYPES.join(", ")}` }, 400);
    }

    const limit = limitParam ? parseInt(limitParam, 10) : undefined;
    const offset = offsetParam ? parseInt(offsetParam, 10) : undefined;

    const gates = await store.list({ projectId, taskId, status, type, limit, offset });
    return c.json(gates);
  });

  // Get pending approval summary
  app.get("/api/approvals/summary", async (c) => {
    const projectId = c.req.query("projectId");
    const summary = await service.getPendingSummary(projectId);
    return c.json(summary);
  });

  // Get single approval gate
  app.get("/api/approvals/:id", async (c) => {
    const gate = await store.get(c.req.param("id"));
    if (!gate) {
      return c.json({ error: "Approval gate not found" }, 404);
    }
    return c.json(gate);
  });

  // Approve a gate
  app.post("/api/approvals/:id/approve", async (c) => {
    const body = await c.req.json();
    const parsed = approveSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }

    const gate = await service.approve(c.req.param("id"), parsed.data.reviewedBy, parsed.data.notes);
    if (!gate) {
      return c.json({ error: "Approval gate not found or not pending" }, 404);
    }
    return c.json(gate);
  });

  // Reject a gate
  app.post("/api/approvals/:id/reject", async (c) => {
    const body = await c.req.json();
    const parsed = rejectSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }

    const gate = await service.reject(c.req.param("id"), parsed.data.reviewedBy, parsed.data.reason);
    if (!gate) {
      return c.json({ error: "Approval gate not found or not pending" }, 404);
    }
    return c.json(gate);
  });

  // Check if file paths need approval
  app.post("/api/approvals/check", async (c) => {
    const body = await c.req.json();
    const parsed = checkSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }

    const needsApproval = service.needsApproval(parsed.data.filePaths, {
      protectedPatterns: parsed.data.protectedPatterns,
    });

    return c.json({ needsApproval });
  });

  return app;
}
