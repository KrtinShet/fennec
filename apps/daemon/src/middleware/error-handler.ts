import { createMiddleware } from "hono/factory";
import type { Logger } from "../logger.js";

export function errorHandler(log: Logger) {
  return createMiddleware(async (c, next) => {
    try {
      await next();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Internal server error";
      const code = err instanceof Error && "code" in err
        ? String((err as Error & { code: string }).code)
        : "INTERNAL_ERROR";
      const status = err instanceof Error && "status" in err
        ? Number((err as Error & { status: number }).status)
        : 500;

      log.error({ err, path: c.req.path, method: c.req.method }, message);

      return c.json({ error: message, code, status }, status as 500);
    }
  });
}
