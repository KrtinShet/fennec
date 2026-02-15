import * as Sentry from "@sentry/node";

export function initSentry() {
  if (!process.env.SENTRY_DSN) return;

  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || "development",
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.2 : 1.0,
  });
}

export function captureError(
  error: Error,
  context?: {
    workspaceId?: string;
    projectId?: string;
    userId?: string;
    threadId?: string;
    taskId?: string;
  },
) {
  if (context) {
    Sentry.setContext("fennec", context);
  }
  Sentry.captureException(error);
}

export { Sentry };
