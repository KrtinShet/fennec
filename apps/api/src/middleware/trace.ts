import { createMiddleware } from "hono/factory";
import { generateTraceId, getTraceId, TRACE_ID_HEADER } from "@fennec/utils";

export type TraceEnv = {
  Variables: {
    traceId: string;
  };
};

/**
 * Trace ID middleware: if the incoming request has an X-Trace-Id header,
 * use it; otherwise generate one. Attaches to `c.set('traceId', id)`
 * and adds the header to the response.
 */
export const traceMiddleware = createMiddleware<TraceEnv>(async (c, next) => {
  const existing = getTraceId(c.req.raw.headers);
  const traceId = existing ?? generateTraceId();

  c.set("traceId", traceId);

  await next();

  c.header(TRACE_ID_HEADER, traceId);
});
