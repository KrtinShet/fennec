import { Hono } from "hono";
import type { PresenceService } from "../services/presence-service.js";
import type { AuthVariables } from "../middleware/auth-context.js";

export function presenceRoutes(presenceService: PresenceService): Hono<{ Variables: AuthVariables }> {
  const app = new Hono<{ Variables: AuthVariables }>();

  app.get("/api/presence", async (c) => {
    const authUser = c.get("user");

    // Track this API call as activity
    if (authUser) {
      presenceService.trackActivity(authUser.id, authUser.orgId, authUser.email, "api.presence");
    }

    const orgId = authUser?.orgId ?? c.req.query("orgId") ?? "";
    if (!orgId) {
      return c.json({ error: "orgId is required (via auth or query param)" }, 400);
    }

    const users = presenceService.getOnlineUsers(orgId);
    const agents = presenceService.getActiveAgents(orgId);

    return c.json({ users, agents });
  });

  return app;
}
