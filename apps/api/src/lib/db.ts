import { createDb, type DB } from "@fennec/db";
import { SpanStatusCode } from "@opentelemetry/api";
import { tracer } from "./telemetry";
import { SpanName, SpanAttr } from "@fennec/types";

let _db: DB | null = null;

export function getDb(): DB {
  if (!_db) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error("DATABASE_URL environment variable is not set");
    }
    _db = createDb(url);
  }
  return _db;
}

/**
 * Execute a DB operation inside an OTel child span.
 * Records table name, operation type, and duration.
 */
export async function withDbSpan<T>(
  table: string,
  operation: string,
  fn: () => T | Promise<T>,
): Promise<T> {
  return tracer.startActiveSpan(SpanName.DB_QUERY, async (span) => {
    span.setAttribute(SpanAttr.DB_TABLE, table);
    span.setAttribute(SpanAttr.DB_OPERATION, operation);
    const start = Date.now();

    try {
      const result = await fn();
      span.setAttribute(SpanAttr.DURATION_MS, Date.now() - start);
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (err) {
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
}

export type { DB };
