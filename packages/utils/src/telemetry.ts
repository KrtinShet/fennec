import { randomBytes } from "node:crypto";

// ─── W3C Trace Context (traceparent) ─────────────────────────────────
// Lightweight helpers for W3C Trace Context propagation without requiring
// the full @opentelemetry/api dependency. These work with plain strings
// so that any package can propagate trace context through HTTP headers
// or message payloads.

export const TRACEPARENT_HEADER = "traceparent";

/** Generate a random 16-byte hex trace ID. */
export function generateOTelTraceId(): string {
  return randomBytes(16).toString("hex");
}

/** Generate a random 8-byte hex span ID. */
export function generateOTelSpanId(): string {
  return randomBytes(8).toString("hex");
}

/**
 * Build a W3C traceparent header value.
 * Format: `{version}-{traceId}-{spanId}-{flags}`
 */
export function buildTraceparent(
  traceId: string,
  spanId: string,
  sampled = true,
): string {
  const flags = sampled ? "01" : "00";
  return `00-${traceId}-${spanId}-${flags}`;
}

/**
 * Parse a W3C traceparent header value.
 * Returns null if the format is invalid.
 */
export function parseTraceparent(
  traceparent: string,
): { traceId: string; spanId: string; sampled: boolean } | null {
  const parts = traceparent.split("-");
  if (parts.length !== 4) return null;
  const [version, traceId, spanId, flags] = parts;
  if (version !== "00") return null;
  if (!traceId || traceId.length !== 32) return null;
  if (!spanId || spanId.length !== 16) return null;
  return {
    traceId,
    spanId,
    sampled: flags === "01",
  };
}

/**
 * Extract the traceId from a traceparent header, or null if invalid.
 */
export function extractTraceId(traceparent: string): string | null {
  const parsed = parseTraceparent(traceparent);
  return parsed?.traceId ?? null;
}
