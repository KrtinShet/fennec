import { Hono } from "hono";
import { z } from "zod";
import type { FeedbackPipeline } from "../services/feedback-pipeline.js";
import type { FeedbackStore, FeedbackCategory, FeedbackSource, FeedbackStatus } from "../stores/feedback-store.js";

// ── Validation schemas ───────────────────────────────────

const ingestSchema = z.object({
  projectId: z.string().min(1, "projectId is required"),
  source: z.enum(["github", "slack", "email", "api", "internal"]),
  content: z.string().min(1, "content is required"),
  title: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const ingestAndCreateTaskSchema = ingestSchema.extend({
  autoApproveThreshold: z.number().min(0).max(1).optional(),
});

const updateFeedbackSchema = z.object({
  status: z.enum(["new", "triaged", "accepted", "rejected", "resolved"]).optional(),
  category: z.enum(["bug", "feature", "improvement", "question", "noise"]).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  taskId: z.string().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

// ── Constants ────────────────────────────────────────────

const VALID_CATEGORIES: FeedbackCategory[] = ["bug", "feature", "improvement", "question", "noise"];
const VALID_SOURCES: FeedbackSource[] = ["github", "slack", "email", "api", "internal"];
const VALID_STATUSES: FeedbackStatus[] = ["new", "triaged", "accepted", "rejected", "resolved"];

// ── Routes ───────────────────────────────────────────────

export function feedbackRoutes(store: FeedbackStore, pipeline: FeedbackPipeline): Hono {
  const app = new Hono();

  // List feedback with optional filters
  app.get("/api/feedback", async (c) => {
    const projectId = c.req.query("projectId");
    const source = c.req.query("source") as FeedbackSource | undefined;
    const status = c.req.query("status") as FeedbackStatus | undefined;
    const category = c.req.query("category") as FeedbackCategory | undefined;
    const limitParam = c.req.query("limit");
    const offsetParam = c.req.query("offset");

    if (source && !VALID_SOURCES.includes(source)) {
      return c.json({ error: `Invalid source '${source}'. Valid: ${VALID_SOURCES.join(", ")}` }, 400);
    }
    if (status && !VALID_STATUSES.includes(status)) {
      return c.json({ error: `Invalid status '${status}'. Valid: ${VALID_STATUSES.join(", ")}` }, 400);
    }
    if (category && !VALID_CATEGORIES.includes(category)) {
      return c.json({ error: `Invalid category '${category}'. Valid: ${VALID_CATEGORIES.join(", ")}` }, 400);
    }

    const limit = limitParam ? parseInt(limitParam, 10) : undefined;
    const offset = offsetParam ? parseInt(offsetParam, 10) : undefined;

    const items = await store.list({ projectId, source, status, category, limit, offset });
    return c.json(items);
  });

  // Ingest raw feedback (classify + store)
  app.post("/api/feedback/ingest", async (c) => {
    const body = await c.req.json();
    const parsed = ingestSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }
    const result = await pipeline.ingest(parsed.data);
    return c.json(result, 201);
  });

  // Get feedback statistics
  app.get("/api/feedback/stats", async (c) => {
    const projectId = c.req.query("projectId");
    const all = await store.list({ projectId, limit: 10_000 });

    const byCategory: Record<string, number> = {};
    const byStatus: Record<string, number> = {};
    const bySource: Record<string, number> = {};
    let totalConfidence = 0;

    for (const item of all) {
      byCategory[item.category] = (byCategory[item.category] ?? 0) + 1;
      byStatus[item.status] = (byStatus[item.status] ?? 0) + 1;
      bySource[item.source] = (bySource[item.source] ?? 0) + 1;
      totalConfidence += item.confidence;
    }

    return c.json({
      total: all.length,
      avgConfidence: all.length > 0 ? totalConfidence / all.length : 0,
      byCategory,
      byStatus,
      bySource,
    });
  });

  // Create feedback directly (without classification pipeline)
  app.post("/api/feedback", async (c) => {
    const body = await c.req.json();
    const parsed = ingestAndCreateTaskSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }

    const { autoApproveThreshold, ...feedbackData } = parsed.data;
    if (autoApproveThreshold !== undefined) {
      const result = await pipeline.ingestAndCreateTask(feedbackData, autoApproveThreshold);
      return c.json(result, 201);
    }

    const result = await pipeline.ingest(feedbackData);
    return c.json(result, 201);
  });

  // Get single feedback item
  app.get("/api/feedback/:id", async (c) => {
    const item = await store.get(c.req.param("id"));
    if (!item) {
      return c.json({ error: "Feedback not found" }, 404);
    }
    return c.json(item);
  });

  // Update feedback item
  app.patch("/api/feedback/:id", async (c) => {
    const body = await c.req.json();
    const parsed = updateFeedbackSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }
    const item = await store.update(c.req.param("id"), parsed.data);
    if (!item) {
      return c.json({ error: "Feedback not found" }, 404);
    }
    return c.json(item);
  });

  // Delete feedback item
  app.delete("/api/feedback/:id", async (c) => {
    const deleted = await store.delete(c.req.param("id"));
    if (!deleted) {
      return c.json({ error: "Feedback not found" }, 404);
    }
    return c.json({ deleted: true });
  });

  // Create task from existing feedback
  app.post("/api/feedback/:id/create-task", async (c) => {
    const item = await store.get(c.req.param("id"));
    if (!item) {
      return c.json({ error: "Feedback not found" }, 404);
    }

    const result = await pipeline.ingestAndCreateTask(
      {
        projectId: item.projectId,
        source: item.source,
        content: item.content,
        title: item.title,
        metadata: item.metadata,
      },
      0, // threshold 0 to force task creation
    );

    return c.json({ feedbackId: item.id, taskId: result.taskId }, 201);
  });

  return app;
}
