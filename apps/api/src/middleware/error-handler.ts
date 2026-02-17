import type { Context } from "hono";
import { AppError } from "../lib/errors";
import { captureError } from "../lib/sentry";
import { createLogger } from "@fennec/utils";

const log = createLogger("error-handler");

export function handleError(err: Error, c: Context) {
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      log.error(
        {
          code: err.code,
          statusCode: err.statusCode,
          path: c.req.path,
          method: c.req.method,
        },
        err.message,
      );
      captureError(err);
    }
    return c.json(
      { error: { code: err.code, message: err.message } },
      err.statusCode as 400 | 403 | 404 | 409 | 500,
    );
  }

  log.error({ err, path: c.req.path, method: c.req.method }, "Unhandled error");
  captureError(err);

  return c.json(
    { error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
    500,
  );
}
