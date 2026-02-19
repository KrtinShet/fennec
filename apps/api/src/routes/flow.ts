/**
 * Flow API Routes — DEFERRED
 *
 * The Flow Editor feature has been strategically deferred.
 * All endpoints return 501 Not Implemented.
 * See: docs/system-design/flow-editor-deferral-adr.md
 */

import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";

const flowRoutes = new Hono<AuthEnv>();

const notImplemented = {
  error: "Not Implemented",
  message:
    "Flow Editor is deferred. See docs/system-design/flow-editor-deferral-adr.md",
  status: 501,
};

// GET /flow-templates
flowRoutes.get("/flow-templates", (c) => c.json(notImplemented, 501));

// GET /projects/:projectId/flows
flowRoutes.get("/projects/:projectId/flows", (c) =>
  c.json(notImplemented, 501),
);

// POST /projects/:projectId/flows
flowRoutes.post("/projects/:projectId/flows", (c) =>
  c.json(notImplemented, 501),
);

// GET /projects/:projectId/flows/:id
flowRoutes.get("/projects/:projectId/flows/:id", (c) =>
  c.json(notImplemented, 501),
);

// PUT /projects/:projectId/flows/:id
flowRoutes.put("/projects/:projectId/flows/:id", (c) =>
  c.json(notImplemented, 501),
);

// DELETE /projects/:projectId/flows/:id
flowRoutes.delete("/projects/:projectId/flows/:id", (c) =>
  c.json(notImplemented, 501),
);

// POST /projects/:projectId/flows/:id/trigger
flowRoutes.post("/projects/:projectId/flows/:id/trigger", (c) =>
  c.json(notImplemented, 501),
);

// GET /flows/:id/runs
flowRoutes.get("/flows/:id/runs", (c) => c.json(notImplemented, 501));

// GET /flow-runs/:id/steps
flowRoutes.get("/flow-runs/:id/steps", (c) => c.json(notImplemented, 501));

// GET /projects/:projectId/flow-approvals
flowRoutes.get("/projects/:projectId/flow-approvals", (c) =>
  c.json(notImplemented, 501),
);

// POST /flow-approvals/:id/approve
flowRoutes.post("/flow-approvals/:id/approve", (c) =>
  c.json(notImplemented, 501),
);

// POST /flow-approvals/:id/reject
flowRoutes.post("/flow-approvals/:id/reject", (c) =>
  c.json(notImplemented, 501),
);

export { flowRoutes };
