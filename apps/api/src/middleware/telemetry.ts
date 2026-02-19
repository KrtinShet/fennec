import { createMiddleware } from "hono/factory";
import { SpanStatusCode } from "@opentelemetry/api";
import { tracer } from "../lib/telemetry";
import { SpanName, SpanAttr } from "@fennec/types";

/**
 * OTel HTTP request tracing middleware.
 * Creates a span for every inbound request with method, route, status code, and duration.
 */
export const telemetryMiddleware = createMiddleware(async (c, next) => {
  const method = c.req.method;
  const route = c.req.routePath || c.req.path;
  const start = Date.now();

  await tracer.startActiveSpan(SpanName.HTTP_REQUEST, async (span) => {
    span.setAttribute(SpanAttr.HTTP_METHOD, method);
    span.setAttribute(SpanAttr.HTTP_ROUTE, route);

    try {
      await next();

      const status = c.res.status;
      span.setAttribute(SpanAttr.HTTP_STATUS_CODE, status);
      span.setAttribute(SpanAttr.DURATION_MS, Date.now() - start);

      if (status >= 500) {
        span.setStatus({ code: SpanStatusCode.ERROR });
      } else {
        span.setStatus({ code: SpanStatusCode.OK });
      }
    } catch (err) {
      span.setAttribute(SpanAttr.HTTP_STATUS_CODE, 500);
      span.setAttribute(SpanAttr.DURATION_MS, Date.now() - start);
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: err instanceof Error ? err.message : String(err),
      });
      span.recordException(err as Error);
      throw err;
    } finally {
      span.end();
    }
  });
});
