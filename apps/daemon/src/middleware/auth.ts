import { createMiddleware } from "hono/factory";
import type { DaemonConfig } from "../config.js";

export function authMiddleware(config: DaemonConfig) {
  return createMiddleware(async (c, next) => {
    // Skip auth for health endpoint
    if (c.req.path === "/api/health") {
      return next();
    }

    // Skip if no API key configured
    if (!config.apiKey) {
      return next();
    }

    const header = c.req.header("Authorization");
    if (!header) {
      return c.json(
        { error: "Missing Authorization header", code: "UNAUTHORIZED", status: 401 },
        401,
      );
    }

    const match = header.match(/^Bearer\s+(.+)$/);
    if (!match || match[1] !== config.apiKey) {
      return c.json(
        { error: "Invalid API key", code: "UNAUTHORIZED", status: 401 },
        401,
      );
    }

    return next();
  });
}
