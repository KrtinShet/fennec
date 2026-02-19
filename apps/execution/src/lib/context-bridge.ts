import { sql } from "drizzle-orm";
import type { DB } from "./db";
import {
  compileContext,
  type CompileContextOptions,
  type CompiledContext,
} from "../services/context-compiler";

/**
 * Bridge function that checks for a cached compiled context on the thread
 * before falling back to inline compilation.
 *
 * In FENNEC_DEPLOYMENT_MODE=distributed, the worker pre-compiles context
 * and stores it in thread.compiled_context. This function reads the cached
 * value first and only compiles inline if it's missing (monolith mode or
 * cache miss).
 *
 * Future: in distributed mode, if context is not cached, this will send a
 * pg NOTIFY to worker:compile_context and park the task/turn. For now,
 * falls back to inline compilation for backward compatibility.
 */
export async function compileContextOrDelegate(
  options: CompileContextOptions,
): Promise<CompiledContext> {
  const { db, threadId } = options;

  // Check for pre-compiled context in the DB
  const rows = await db.execute(sql`
    SELECT compiled_context, context_compiled_at
    FROM thread
    WHERE id = ${threadId}
      AND compiled_context IS NOT NULL
      AND context_compiled_at IS NOT NULL
      AND context_compiled_at > NOW() - INTERVAL '10 minutes'
  `);

  const row = (rows as unknown as Array<Record<string, unknown>>)[0];
  if (row?.compiled_context) {
    const cached = row.compiled_context as CompiledContext;
    if (cached.systemPrompt && cached.tokenEstimate) {
      console.log(
        `[context-bridge] Using cached compiled context for thread ${threadId}`,
      );
      return cached;
    }
  }

  // Fallback: compile inline (monolith mode or cache miss)
  return compileContext(options);
}
