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

  // Fallback: compile inline (monolith mode)
  // TODO: In distributed mode, check for pre-compiled context cache on thread
  return compileContext(options);
}
