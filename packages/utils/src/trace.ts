import { randomUUID } from "node:crypto";

export const TRACE_ID_HEADER = "X-Trace-Id";

/** Generate a new trace ID (UUID v4). */
export function generateTraceId(): string {
  return randomUUID();
}

/** Extract trace ID from a Headers object (standard Web API Headers). */
export function getTraceId(headers: Headers): string | null {
  return headers.get(TRACE_ID_HEADER);
}

/** Inject a trace ID into a Headers object. */
export function injectTraceId(headers: Headers, traceId: string): void {
  headers.set(TRACE_ID_HEADER, traceId);
}
