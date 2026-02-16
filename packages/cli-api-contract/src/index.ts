import { oc as ocBase } from "@orpc/contract";
import { z } from "zod";

const oc = ocBase.errors({
  UNAUTHORIZED: {
    message: "Unauthorized",
  },
  NOT_FOUND: {
    message: "Not found",
  },
  CONFLICT: {
    message: "Conflict",
  },
  INTERNAL_ERROR: {
    message: "Internal server error",
  },
  RATE_LIMIT_EXCEEDED: {
    message: "Rate limit exceeded",
  },
});

// ─── Auth ────────────────────────────────────────────────────────────────

const loginContract = oc.input(z.object({ token: z.string() })).output(
  z.object({
    userId: z.string(),
    name: z.string().nullable(),
    email: z.string().nullable(),
  }),
);

const statusContract = oc.input(z.void()).output(
  z.object({
    userId: z.string(),
    name: z.string().nullable(),
    email: z.string().nullable(),
  }),
);

const sessionContract = oc
  .input(z.void())
  .output(z.object({ userId: z.string() }));

// ─── Threads ─────────────────────────────────────────────────────────────

const listThreadsContract = oc
  .input(
    z.object({
      projectId: z.string(),
      status: z.string().optional(),
      limit: z.number().optional(),
    }),
  )
  .output(
    z.array(
      z.object({
        id: z.string(),
        title: z.string().nullable(),
        status: z.string().nullable(),
        updatedAt: z.string().nullable(),
      }),
    ),
  );

const createThreadContract = oc
  .input(
    z.object({
      projectId: z.string(),
      message: z.string(),
      repository: z.string().optional(),
    }),
  )
  .output(
    z.object({
      id: z.string(),
      title: z.string().nullable(),
      status: z.string().nullable(),
    }),
  );

const showThreadContract = oc
  .input(z.object({ threadId: z.string(), projectId: z.string() }))
  .output(
    z.object({
      id: z.string(),
      title: z.string().nullable(),
      status: z.string().nullable(),
      createdAt: z.string().nullable(),
      updatedAt: z.string().nullable(),
      repository: z.string().nullable(),
      branch: z.string().nullable(),
    }),
  );

const getMessagesContract = oc.input(z.object({ threadId: z.string() })).output(
  z.array(
    z.object({
      role: z.string().nullable(),
      content: z.string().nullable(),
      createdAt: z.string().nullable(),
    }),
  ),
);

// ─── Tasks ───────────────────────────────────────────────────────────────

const listTasksContract = oc
  .input(
    z.object({
      projectId: z.string(),
      status: z.string().optional(),
    }),
  )
  .output(
    z.array(
      z.object({
        id: z.string(),
        title: z.string().nullable(),
        status: z.string().nullable(),
        priority: z.string().nullable(),
        threadId: z.string().nullable(),
        updatedAt: z.string().nullable(),
      }),
    ),
  );

const showTaskContract = oc
  .input(z.object({ taskId: z.string(), projectId: z.string() }))
  .output(
    z.object({
      id: z.string(),
      title: z.string().nullable(),
      description: z.string().nullable(),
      status: z.string().nullable(),
      priority: z.string().nullable(),
      threadId: z.string().nullable(),
      createdAt: z.string().nullable(),
      updatedAt: z.string().nullable(),
    }),
  );

// ─── Session / Lock ──────────────────────────────────────────────────────

const sessionLockContract = oc.input(z.object({ threadId: z.string() })).output(
  z.object({
    lockId: z.string(),
    lockedAt: z.string(),
    expiresAt: z.string(),
  }),
);

const sessionUnlockContract = oc
  .input(z.object({ threadId: z.string() }))
  .output(z.object({ success: z.boolean() }));

const sessionStatusContract = oc
  .input(z.object({ threadId: z.string(), projectId: z.string() }))
  .output(
    z.object({
      locked: z.boolean(),
      lockedBy: z.string().nullable(),
      lockType: z.string().nullable(),
      lockedAt: z.string().nullable(),
      expiresAt: z.string().nullable(),
    }),
  );

const sessionPullContract = oc
  .input(z.object({ threadId: z.string(), projectId: z.string() }))
  .output(z.object({ data: z.any() }));

const sessionPushContract = oc
  .input(z.object({ threadId: z.string(), data: z.any() }))
  .output(z.object({ success: z.boolean() }));

const sessionSyncContract = oc
  .input(
    z.object({
      threadId: z.string(),
      projectId: z.string(),
      data: z.any().optional(),
    }),
  )
  .output(z.object({ data: z.any(), synced: z.boolean() }));

// ─── Dashboard ───────────────────────────────────────────────────────────

const dashboardOverviewContract = oc
  .input(z.object({ projectId: z.string() }))
  .output(
    z.object({
      activeThreads: z.number(),
      runningTasks: z.number(),
      totalCosts: z.number().nullable(),
      recentThreads: z.array(
        z.object({
          id: z.string(),
          title: z.string().nullable(),
          status: z.string().nullable(),
          updatedAt: z.string().nullable(),
        }),
      ),
    }),
  );

// ─── Contract Router ─────────────────────────────────────────────────────

export const cliAPIContract = {
  auth: {
    login: loginContract,
    status: statusContract,
    session: sessionContract,
  },
  threads: {
    list: listThreadsContract,
    create: createThreadContract,
    show: showThreadContract,
    getMessages: getMessagesContract,
  },
  tasks: {
    list: listTasksContract,
    show: showTaskContract,
  },
  session: {
    lock: sessionLockContract,
    unlock: sessionUnlockContract,
    status: sessionStatusContract,
    pull: sessionPullContract,
    push: sessionPushContract,
    sync: sessionSyncContract,
  },
  dashboard: {
    overview: dashboardOverviewContract,
  },
};
