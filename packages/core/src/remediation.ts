import type { EventBus } from "./event-bus.js";
import type { PluginLoader } from "./plugin-loader.js";
import type { AgentHandle, PRHandle, ReviewComment } from "./types.js";

export interface RemediationConfig {
  /** Max fix attempts per PR for CI failures. Default 3. */
  maxCIRetries: number;
  /** Max fix attempts per PR for review comments. Default 3. */
  maxReviewRetries: number;
  /** Base delay (ms) for exponential backoff between retries. Default 5000. */
  backoffBaseMs: number;
  /** Backoff multiplier. Default 2. */
  backoffMultiplier: number;
  /** Max backoff delay cap (ms). Default 120000 (2 min). */
  backoffMaxMs: number;
  /** Workspace path resolver: given a PRHandle, return the workspace path for the agent. */
  resolveWorkspacePath: (pr: PRHandle) => Promise<string>;
}

const DEFAULT_CONFIG: RemediationConfig = {
  maxCIRetries: 3,
  maxReviewRetries: 3,
  backoffBaseMs: 5_000,
  backoffMultiplier: 2,
  backoffMaxMs: 120_000,
  resolveWorkspacePath: async (pr) => `/tmp/fennec/${pr.owner}/${pr.repo}/${String(pr.id)}`,
};

interface AttemptTracker {
  ciAttempts: number;
  reviewAttempts: number;
}

function prKey(pr: PRHandle): string {
  return `${pr.owner}/${pr.repo}#${String(pr.id)}`;
}

export interface RemediationEngine {
  start(): void;
  stop(): void;
  getAttempts(pr: PRHandle): { ci: number; review: number };
  resetAttempts(pr: PRHandle): void;
}

export function createRemediationEngine(
  eventBus: EventBus,
  plugins: PluginLoader,
  config?: Partial<RemediationConfig>,
): RemediationEngine {
  const cfg: RemediationConfig = { ...DEFAULT_CONFIG, ...config };
  const attempts = new Map<string, AttemptTracker>();

  function getTracker(pr: PRHandle): AttemptTracker {
    const key = prKey(pr);
    let tracker = attempts.get(key);
    if (!tracker) {
      tracker = { ciAttempts: 0, reviewAttempts: 0 };
      attempts.set(key, tracker);
    }
    return tracker;
  }

  function backoffDelay(attempt: number): number {
    const delay = cfg.backoffBaseMs * Math.pow(cfg.backoffMultiplier, attempt - 1);
    return Math.min(delay, cfg.backoffMaxMs);
  }

  function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function handleCIFailed(data: {
    pr: PRHandle;
    jobId: string;
    logs?: string;
  }): Promise<void> {
    const tracker = getTracker(data.pr);
    tracker.ciAttempts++;

    if (tracker.ciAttempts > cfg.maxCIRetries) {
      await eventBus.emit("notification.send", {
        notification: {
          type: "escalation",
          title: "CI fix attempts exhausted",
          body: `PR ${prKey(data.pr)} failed CI ${String(tracker.ciAttempts - 1)} times. Manual intervention needed.`,
          metadata: { pr: data.pr, jobId: data.jobId },
        },
      });
      return;
    }

    if (tracker.ciAttempts > 1) {
      await sleep(backoffDelay(tracker.ciAttempts));
    }

    let logs = data.logs;
    if (!logs) {
      const scm = plugins.getOptional("scm");
      if (scm) {
        try {
          logs = await scm.getCILogs(data.pr, data.jobId);
        } catch {
          logs = "(failed to retrieve CI logs)";
        }
      }
    }

    const prompt = buildCIFixPrompt(data.pr, data.jobId, logs, tracker.ciAttempts);
    const workspacePath = await cfg.resolveWorkspacePath(data.pr);

    const agent = plugins.get("agent");
    let handle: AgentHandle | undefined;
    try {
      handle = await agent.spawn({
        sessionId: `ci-fix-${prKey(data.pr)}-${String(tracker.ciAttempts)}`,
        taskId: `ci-fix-${prKey(data.pr)}`,
        workspacePath,
        context: prompt,
      });

      await eventBus.emit("agent.spawned", {
        session: {
          sessionId: handle.sessionId,
          taskId: `ci-fix-${prKey(data.pr)}`,
          workspacePath,
          context: prompt,
        },
        handle,
      });
    } catch (err) {
      await eventBus.emit("notification.send", {
        notification: {
          type: "warning",
          title: "CI remediation agent failed to spawn",
          body: `Could not spawn agent for ${prKey(data.pr)}: ${(err as Error).message}`,
          metadata: { pr: data.pr, attempt: tracker.ciAttempts },
        },
      });
    }
  }

  async function handleReviewCommented(data: {
    pr: PRHandle;
    comments: ReviewComment[];
  }): Promise<void> {
    if (data.comments.length === 0) return;

    const tracker = getTracker(data.pr);
    tracker.reviewAttempts++;

    if (tracker.reviewAttempts > cfg.maxReviewRetries) {
      await eventBus.emit("notification.send", {
        notification: {
          type: "escalation",
          title: "Review fix attempts exhausted",
          body: `PR ${prKey(data.pr)} has had ${String(tracker.reviewAttempts - 1)} review fix attempts. Manual intervention needed.`,
          metadata: { pr: data.pr, commentCount: data.comments.length },
        },
      });
      return;
    }

    if (tracker.reviewAttempts > 1) {
      await sleep(backoffDelay(tracker.reviewAttempts));
    }

    let comments = data.comments;
    if (comments.length === 0) {
      const scm = plugins.getOptional("scm");
      if (scm) {
        try {
          comments = await scm.getReviewComments(data.pr);
        } catch {
          comments = [];
        }
      }
    }

    const prompt = buildReviewFixPrompt(data.pr, comments, tracker.reviewAttempts);
    const workspacePath = await cfg.resolveWorkspacePath(data.pr);

    const agent = plugins.get("agent");
    let handle: AgentHandle | undefined;
    try {
      handle = await agent.spawn({
        sessionId: `review-fix-${prKey(data.pr)}-${String(tracker.reviewAttempts)}`,
        taskId: `review-fix-${prKey(data.pr)}`,
        workspacePath,
        context: prompt,
      });

      await eventBus.emit("agent.spawned", {
        session: {
          sessionId: handle.sessionId,
          taskId: `review-fix-${prKey(data.pr)}`,
          workspacePath,
          context: prompt,
        },
        handle,
      });
    } catch (err) {
      await eventBus.emit("notification.send", {
        notification: {
          type: "warning",
          title: "Review remediation agent failed to spawn",
          body: `Could not spawn agent for ${prKey(data.pr)}: ${(err as Error).message}`,
          metadata: { pr: data.pr, attempt: tracker.reviewAttempts },
        },
      });
    }
  }

  let registered = false;

  return {
    start() {
      if (registered) return;
      registered = true;
      eventBus.on("ci.failed", handleCIFailed);
      eventBus.on("review.commented", handleReviewCommented);
    },

    stop() {
      if (!registered) return;
      registered = false;
      eventBus.off("ci.failed", handleCIFailed);
      eventBus.off("review.commented", handleReviewCommented);
    },

    getAttempts(pr: PRHandle) {
      const tracker = attempts.get(prKey(pr));
      return { ci: tracker?.ciAttempts ?? 0, review: tracker?.reviewAttempts ?? 0 };
    },

    resetAttempts(pr: PRHandle) {
      attempts.delete(prKey(pr));
    },
  };
}

function buildCIFixPrompt(
  pr: PRHandle,
  jobId: string,
  logs: string | undefined,
  attempt: number,
): string {
  const parts = [
    `CI job "${jobId}" failed on PR #${String(pr.id)} (${pr.owner}/${pr.repo}).`,
    `This is fix attempt ${String(attempt)}.`,
    "",
    "Your task: analyze the CI failure logs below and fix the issues in the codebase.",
    "After making changes, commit and push so CI re-runs.",
    "",
  ];

  if (logs) {
    parts.push("--- CI Logs ---", logs, "--- End CI Logs ---", "");
  } else {
    parts.push("(No CI logs available — inspect the code for likely issues.)", "");
  }

  if (attempt > 1) {
    parts.push(
      `Previous ${String(attempt - 1)} attempt(s) did not resolve the issue.`,
      "Try a different approach or investigate more deeply.",
      "",
    );
  }

  return parts.join("\n");
}

function buildReviewFixPrompt(
  pr: PRHandle,
  comments: ReviewComment[],
  attempt: number,
): string {
  const parts = [
    `Review comments on PR #${String(pr.id)} (${pr.owner}/${pr.repo}) need to be addressed.`,
    `This is fix attempt ${String(attempt)}.`,
    "",
    "Your task: address each review comment below by making the requested changes.",
    "After making changes, commit and push.",
    "",
    "--- Review Comments ---",
  ];

  for (const c of comments) {
    const location = c.path ? `${c.path}${c.line ? `:${String(c.line)}` : ""}` : "(general)";
    parts.push(`[${c.author}] ${location}: ${c.body}`);
  }

  parts.push("--- End Review Comments ---", "");

  if (attempt > 1) {
    parts.push(
      `Previous ${String(attempt - 1)} attempt(s) did not fully resolve all comments.`,
      "Pay careful attention to any remaining issues.",
      "",
    );
  }

  return parts.join("\n");
}
