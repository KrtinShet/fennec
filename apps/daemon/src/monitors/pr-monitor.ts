import type { EventBus } from "@fennec/core";
import type { ScmPlugin, PRHandle, CIStatus } from "@fennec/core";
import type { Logger } from "../logger.js";

interface TrackedPR {
  pr: PRHandle;
  taskId: string;
  lastCIState: string;
  lastReviewState: string;
}

export class PRMonitor {
  private tracked = new Map<string, TrackedPR>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  constructor(
    private eventBus: EventBus,
    private scmPlugin: ScmPlugin,
    private log: Logger,
    private pollIntervalMs = 60_000,
  ) {
    // Listen for PRs created by task execution
    this.eventBus.on("pr.created", (data: { pr: PRHandle; taskId: string }) => {
      this.track(data.pr, data.taskId);
    });

    // Stop tracking merged PRs
    this.eventBus.on("pr.merged", (data: { pr: PRHandle }) => {
      this.untrack(data.pr);
    });
  }

  private prKey(pr: PRHandle): string {
    return `${pr.owner}/${pr.repo}#${String(pr.id)}`;
  }

  track(pr: PRHandle, taskId: string): void {
    const key = this.prKey(pr);
    if (this.tracked.has(key)) return;
    this.tracked.set(key, {
      pr,
      taskId,
      lastCIState: "unknown",
      lastReviewState: "open",
    });
    this.log.info({ prKey: key }, "Tracking PR for auto-remediation");
  }

  untrack(pr: PRHandle): void {
    this.tracked.delete(this.prKey(pr));
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.log.info(
      { intervalMs: this.pollIntervalMs, tracked: this.tracked.size },
      "PR Monitor started",
    );
    this.timer = setInterval(() => {
      void this.poll();
    }, this.pollIntervalMs);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.log.info("PR Monitor stopped");
  }

  get trackedCount(): number {
    return this.tracked.size;
  }

  private async poll(): Promise<void> {
    for (const [key, tracked] of this.tracked) {
      try {
        await this.checkPR(key, tracked);
      } catch (err) {
        this.log.error({ err, prKey: key }, "Failed to check PR status");
      }
    }
  }

  private async checkPR(key: string, tracked: TrackedPR): Promise<void> {
    // Check CI status
    let ciStatus: CIStatus;
    try {
      ciStatus = await this.scmPlugin.getCIStatus(tracked.pr);
    } catch {
      return; // Skip this PR if we can't get CI status (rate limit, auth, etc.)
    }

    // Detect CI failure transition
    if (ciStatus.state === "failing" && tracked.lastCIState !== "failing") {
      const failedJob = ciStatus.jobs.find((j) => j.conclusion === "failure");
      if (failedJob) {
        this.log.info({ prKey: key, jobId: failedJob.id }, "CI failure detected");
        void this.eventBus.emit("ci.failed", {
          pr: tracked.pr,
          jobId: failedJob.id,
        });
      }
    }

    // Detect CI passing (reset remediation attempts)
    if (ciStatus.state === "passing" && tracked.lastCIState === "failing") {
      this.log.info({ prKey: key }, "CI passing after previous failure");
      void this.eventBus.emit("ci.passed", { pr: tracked.pr });
    }

    tracked.lastCIState = ciStatus.state;

    // Check review status
    try {
      const prStatus = await this.scmPlugin.getPRStatus(tracked.pr);
      if (prStatus === "changes_requested" && tracked.lastReviewState !== "changes_requested") {
        this.log.info({ prKey: key }, "Review changes requested detected");
        const comments = await this.scmPlugin.getReviewComments(tracked.pr);
        if (comments.length > 0) {
          void this.eventBus.emit("review.commented", {
            pr: tracked.pr,
            comments,
          });
        }
      }

      // Stop tracking merged/closed PRs
      if (prStatus === "merged" || prStatus === "closed") {
        this.log.info({ prKey: key, status: prStatus }, "PR closed, untracking");
        this.tracked.delete(key);
      }

      tracked.lastReviewState = prStatus;
    } catch {
      // Non-fatal — skip review check
    }
  }
}
