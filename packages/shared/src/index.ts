// Fennec pipeline test: 2026-03-02T08:00
// @fennec/shared — Shared utilities for Fennec plugins and packages

/**
 * Minimal structured logger interface that plugins accept optionally.
 * Compatible with pino, winston, or any logger that supports structured args.
 * Plugins default to a noop logger when none is provided.
 */
export interface PluginLogger {
  info(obj: Record<string, unknown>, msg: string): void;
  debug(obj: Record<string, unknown>, msg: string): void;
  warn(obj: Record<string, unknown>, msg: string): void;
  error(obj: Record<string, unknown>, msg: string): void;
}

/** A logger that silently discards all messages. Used as the default when no logger is injected. */
export const noopLogger: PluginLogger = {
  info: () => {},
  debug: () => {},
  warn: () => {},
  error: () => {},
};
