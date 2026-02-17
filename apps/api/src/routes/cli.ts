import { Hono } from "hono";
import { implement } from "@orpc/server";
import { cliAPIContract } from "@fennec/cli-api-contract";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { eq } from "drizzle-orm";
import { project as projectTable } from "@fennec/db";
import { NotFoundError } from "../lib/errors";
import * as threadService from "../services/thread";
import { getTasksByProject, getTaskById } from "../services/task";
import { getDashboard } from "../services/dashboard";

const os = implement(cliAPIContract).$context<{
  userId: string;
}>();

// ─── Auth ────────────────────────────────────────────────────────────────

const session = os.auth.session.handler(async ({ context }) => {
  return { userId: context.userId };
});

const login = os.auth.login.handler(async ({ context }) => {
  // Token already validated by middleware — return user info
  return { userId: context.userId, name: null, email: null };
});

const status = os.auth.status.handler(async ({ context }) => {
  return { userId: context.userId, name: null, email: null };
});

// ─── Threads ─────────────────────────────────────────────────────────────

const listThreads = os.threads.list.handler(async ({ input, context }) => {
  const db = getDb();
  const threads = await threadService.getThreadsByProject({
    db,
    projectId: input.projectId,
  });

  let result = threads.map((t) => ({
    id: t.id,
    title: t.title ?? null,
    status: t.status ?? null,
    updatedAt: t.updatedAt?.toISOString() ?? null,
  }));

  if (input.status) {
    result = result.filter((t) => t.status === input.status);
  }

  // Sort by most recently updated
  result.sort((a, b) => {
    if (!a.updatedAt || !b.updatedAt) return 0;
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  if (input.limit) {
    result = result.slice(0, input.limit);
  }

  return result;
});

const createThread = os.threads.create.handler(async ({ input }) => {
  const db = getDb();

  // Look up the project to get its workspaceId
  const [proj] = await db
    .select({ workspaceId: projectTable.workspaceId })
    .from(projectTable)
    .where(eq(projectTable.id, input.projectId))
    .limit(1);

  if (!proj) {
    throw new NotFoundError("Project", input.projectId);
  }

  const created = await threadService.createThread({
    db,
    projectId: input.projectId,
    workspaceId: proj.workspaceId,
    title: input.message.slice(0, 100),
    initialMessage: input.message,
  });

  return {
    id: created.id,
    title: created.title ?? null,
    status: created.status ?? null,
  };
});

const showThread = os.threads.show.handler(async ({ input }) => {
  const db = getDb();
  const t = await threadService.getThreadById({
    db,
    threadId: input.threadId,
    projectId: input.projectId,
  });
  return {
    id: t.id,
    title: t.title ?? null,
    status: t.status ?? null,
    createdAt: t.createdAt?.toISOString() ?? null,
    updatedAt: t.updatedAt?.toISOString() ?? null,
    repository: null,
    branch: null,
  };
});

const getMessages = os.threads.getMessages.handler(async ({ input }) => {
  const db = getDb();
  const msgs = await threadService.getMessagesByThread({
    db,
    threadId: input.threadId,
  });
  return msgs.map((m) => ({
    role: m.role ?? null,
    content: m.content ?? null,
    createdAt: m.createdAt?.toISOString() ?? null,
  }));
});

// ─── Tasks ───────────────────────────────────────────────────────────────

const listTasks = os.tasks.list.handler(async ({ input }) => {
  const db = getDb();
  const tasks = await getTasksByProject({
    db,
    projectId: input.projectId,
    status: input.status,
  });

  return tasks.map((t) => ({
    id: t.id,
    title: t.title ?? null,
    status: t.status ?? null,
    priority: t.priority ?? null,
    threadId: t.threadId ?? null,
    updatedAt: t.updatedAt?.toISOString() ?? null,
  }));
});

const showTask = os.tasks.show.handler(async ({ input }) => {
  const db = getDb();
  const t = await getTaskById({
    db,
    taskId: input.taskId,
    projectId: input.projectId,
  });
  return {
    id: t.id,
    title: t.title ?? null,
    description: t.description ?? null,
    status: t.status ?? null,
    priority: t.priority ?? null,
    threadId: t.threadId ?? null,
    createdAt: t.createdAt?.toISOString() ?? null,
    updatedAt: t.updatedAt?.toISOString() ?? null,
  };
});

// ─── Session / Lock ──────────────────────────────────────────────────────

const lockSession = os.session.lock.handler(async ({ input, context }) => {
  const db = getDb();
  return threadService.acquireLock({
    db,
    threadId: input.threadId,
    userId: context.userId,
  });
});

const unlockSession = os.session.unlock.handler(async ({ input, context }) => {
  const db = getDb();
  await threadService.releaseLock({
    db,
    threadId: input.threadId,
    userId: context.userId,
  });
  return { success: true };
});

const sessionStatus = os.session.status.handler(async ({ input }) => {
  const db = getDb();
  const t = await threadService.getThreadById({
    db,
    threadId: input.threadId,
    projectId: input.projectId,
  });
  const locked = threadService.isThreadLocked(t);
  const LOCK_TIMEOUT_MS = 24 * 60 * 60 * 1000;
  const expiresAt = t.lockedAt
    ? new Date(t.lockedAt.getTime() + LOCK_TIMEOUT_MS).toISOString()
    : null;

  return {
    locked,
    lockedBy: locked ? (t.lockedBy ?? null) : null,
    lockType: locked ? (t.lockType ?? null) : null,
    lockedAt: locked && t.lockedAt ? t.lockedAt.toISOString() : null,
    expiresAt: locked ? expiresAt : null,
  };
});

const pullSession = os.session.pull.handler(async ({ input }) => {
  const db = getDb();
  const t = await threadService.getThreadById({
    db,
    threadId: input.threadId,
    projectId: input.projectId,
  });
  return { data: t };
});

const pushSession = os.session.push.handler(async () => {
  // Placeholder — session push requires sync logic
  return { success: true };
});

const syncSession = os.session.sync.handler(async ({ input }) => {
  const db = getDb();
  const t = await threadService.getThreadById({
    db,
    threadId: input.threadId,
    projectId: input.projectId,
  });
  return { data: t, synced: true };
});

// ─── Dashboard ───────────────────────────────────────────────────────────

const dashboardOverview = os.dashboard.overview.handler(async ({ input }) => {
  const db = getDb();
  const data = await getDashboard({ db, projectId: input.projectId });

  // Get threads for the project to compute active count + recent list
  const threads = await threadService.getThreadsByProject({
    db,
    projectId: input.projectId,
  });
  const activeStatuses = ["working", "booting", "queued", "awaiting_input"];
  const activeThreads = threads.filter(
    (t) => t.status && activeStatuses.includes(t.status),
  );

  const recentThreads = [...threads]
    .sort((a, b) => {
      const aTime = a.updatedAt?.getTime() ?? 0;
      const bTime = b.updatedAt?.getTime() ?? 0;
      return bTime - aTime;
    })
    .slice(0, 5)
    .map((t) => ({
      id: t.id,
      title: t.title ?? null,
      status: t.status ?? null,
      updatedAt: t.updatedAt?.toISOString() ?? null,
    }));

  return {
    activeThreads: activeThreads.length,
    runningTasks: data.runningTasks.length,
    totalCosts: data.costBurn.summary.total_usd ?? null,
    recentThreads,
  };
});

// ─── Router ──────────────────────────────────────────────────────────────

export const cliRouter = os.router({
  auth: { login, status, session },
  threads: {
    list: listThreads,
    create: createThread,
    show: showThread,
    getMessages,
  },
  tasks: { list: listTasks, show: showTask },
  session: {
    lock: lockSession,
    unlock: unlockSession,
    status: sessionStatus,
    pull: pullSession,
    push: pushSession,
    sync: syncSession,
  },
  dashboard: { overview: dashboardOverview },
});

// ─── Hono Route ──────────────────────────────────────────────────────────

const cliRoutes = new Hono<AuthEnv>();

// The ORPC handler will be mounted at /cli/* when the Hono adapter is available.
// CLI commands currently use standard REST routes (threads, tasks, etc.) directly.
cliRoutes.all("/cli/*", async (c) => {
  return c.json(
    {
      error:
        "ORPC endpoint not yet available. CLI commands use REST routes directly.",
      docs: "/api/health",
    },
    501,
  );
});

export { cliRoutes };
