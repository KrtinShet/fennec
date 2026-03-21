import { Hono } from "hono";
import type { SessionManager, SessionStatus } from "../services/session-manager.js";

const VALID_STATUSES: readonly SessionStatus[] = [
  "pending",
  "running",
  "completed",
  "failed",
  "stuck",
  "timeout",
];

export function sessionRoutes(sessionManager: SessionManager): Hono {
  const app = new Hono();

  // List all sessions with optional filters
  app.get("/api/sessions", (c) => {
    const status = c.req.query("status") as SessionStatus | undefined;
    const projectId = c.req.query("projectId");
    const role = c.req.query("role");

    if (status && !VALID_STATUSES.includes(status)) {
      return c.json(
        { error: `Invalid status '${status}'. Valid: ${VALID_STATUSES.join(", ")}` },
        400,
      );
    }

    let sessions = sessionManager.getAllSessions();

    if (status) {
      sessions = sessions.filter((s) => s.status === status);
    }
    if (projectId) {
      sessions = sessions.filter((s) => s.projectId === projectId);
    }
    if (role) {
      sessions = sessions.filter((s) => s.role === role);
    }

    return c.json(sessions);
  });

  // List active (running) sessions
  app.get("/api/sessions/active", (c) => {
    const sessions = sessionManager.getActiveSessions();
    return c.json(sessions);
  });

  // Get a single session by ID
  app.get("/api/sessions/:id", (c) => {
    const id = c.req.param("id");
    const session = sessionManager.getSession(id);
    if (!session) {
      return c.json({ error: "Session not found" }, 404);
    }
    return c.json(session);
  });

  // Get sessions for a specific task
  app.get("/api/sessions/task/:taskId", (c) => {
    const taskId = c.req.param("taskId");
    const sessions = sessionManager.getSessionsByTask(taskId);
    return c.json(sessions);
  });

  return app;
}
