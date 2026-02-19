/**
 * Webhook Flow Mapping Routes — DEFERRED
 *
 * The Flow Editor feature has been strategically deferred.
 * All endpoints return 501 Not Implemented.
 * See: docs/system-design/flow-editor-deferral-adr.md
 */

import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";

const router = new Hono<AuthEnv>();

const notImplemented = {
  error: "Not Implemented",
  message:
    "Flow Editor is deferred. See docs/system-design/flow-editor-deferral-adr.md",
  status: 501,
};

// GET /workspaces/:workspaceId/webhook-mappings
router.get("/workspaces/:workspaceId/webhook-mappings", (c) =>
  c.json(notImplemented, 501),
);

// POST /workspaces/:workspaceId/webhook-mappings
router.post("/workspaces/:workspaceId/webhook-mappings", (c) =>
  c.json(notImplemented, 501),
);

// PUT /workspaces/:workspaceId/webhook-mappings/:id
router.put("/workspaces/:workspaceId/webhook-mappings/:id", (c) =>
  c.json(notImplemented, 501),
);

// DELETE /workspaces/:workspaceId/webhook-mappings/:id
router.delete("/workspaces/:workspaceId/webhook-mappings/:id", (c) =>
  c.json(notImplemented, 501),
);

export { router as webhookFlowRoutes };
