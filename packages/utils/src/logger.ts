import pino from "pino";

export type LoggerContext = {
  requestId?: string;
  taskId?: string;
  threadId?: string;
  workspaceId?: string;
  projectId?: string;
  userId?: string;
  [key: string]: unknown;
};

const isDev = process.env.NODE_ENV !== "production";

const baseOptions: pino.LoggerOptions = {
  level: process.env.LOG_LEVEL || (isDev ? "debug" : "info"),
  ...(isDev && {
    transport: {
      target: "pino-pretty",
      options: {
        colorize: true,
        translateTime: "HH:MM:ss",
        ignore: "pid,hostname",
      },
    },
  }),
};

export function createLogger(
  name: string,
  context?: LoggerContext,
): pino.Logger {
  return pino({
    ...baseOptions,
    name,
    ...(context && { base: { ...context } }),
  });
}

export const logger = createLogger("fennec");

export type Logger = pino.Logger;
