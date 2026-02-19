import pg from "pg";

// ─── Types ──────────────────────────────────────────────────────────────

export interface JobPayload {
  [key: string]: unknown;
}

export type JobHandler = (payload: JobPayload) => Promise<void>;

export interface JobRunnerConfig {
  maxConcurrentJobs: number;
  jobTimeoutMs: number;
}

interface PgNotification {
  channel: string;
  payload?: string;
}

// ─── JobRunner ──────────────────────────────────────────────────────────

const DEFAULT_CONFIG: JobRunnerConfig = {
  maxConcurrentJobs: 5,
  jobTimeoutMs: 120_000, // 2 minutes
};

export class JobRunner {
  private config: JobRunnerConfig;
  private handlers = new Map<string, JobHandler>();
  private client: pg.Client | null = null;
  private connectionString: string;
  private inFlightCount = 0;
  private buffer: PgNotification[] = [];
  private connected = false;
  private draining = false;

  constructor(connectionString: string, config?: Partial<JobRunnerConfig>) {
    this.connectionString = connectionString;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /** Get the number of currently in-flight jobs. */
  getActiveJobCount(): number {
    return this.inFlightCount;
  }

  /** Register a handler for a pg NOTIFY channel. */
  subscribe(channel: string, handler: JobHandler): void {
    this.handlers.set(channel, handler);
  }

  /** Start listening on all registered channels. */
  async start(): Promise<void> {
    this.client = new pg.Client({
      connectionString: this.connectionString,
    });
    await this.client.connect();
    this.connected = true;

    this.client.on("notification", (msg) => this.onNotification(msg));
    this.client.on("error", (err) => {
      console.error("[job-runner] PG connection error:", err.message);
      this.connected = false;
    });

    // LISTEN on all registered channels
    for (const channel of this.handlers.keys()) {
      await this.client.query(`LISTEN "${channel}"`);
      console.log(`[job-runner] Listening on channel: ${channel}`);
    }

    console.log(
      `[job-runner] Started (maxConcurrent=${this.config.maxConcurrentJobs}, timeout=${this.config.jobTimeoutMs}ms)`,
    );
  }

  /** Stop the job runner and close the PG connection. */
  async stop(): Promise<void> {
    this.draining = true;
    if (this.client) {
      try {
        await this.client.end();
      } catch {
        // Already disconnected
      }
    }
    this.client = null;
    this.connected = false;
    console.log("[job-runner] Stopped");
  }

  // ─── Internal ───────────────────────────────────────────────────────

  private onNotification(msg: pg.Notification): void {
    const notification: PgNotification = {
      channel: msg.channel,
      payload: msg.payload,
    };

    if (this.inFlightCount >= this.config.maxConcurrentJobs) {
      // At capacity, buffer the notification
      this.buffer.push(notification);
      console.log(
        `[job-runner] At capacity (${this.inFlightCount}/${this.config.maxConcurrentJobs}), buffering ${msg.channel} job`,
      );
      return;
    }

    void this.dispatch(notification);
  }

  private async dispatch(notification: PgNotification): Promise<void> {
    const handler = this.handlers.get(notification.channel);
    if (!handler) {
      console.warn(
        `[job-runner] No handler for channel: ${notification.channel}`,
      );
      return;
    }

    let payload: JobPayload;
    try {
      payload = notification.payload
        ? (JSON.parse(notification.payload) as JobPayload)
        : {};
    } catch {
      console.error(
        `[job-runner] Failed to parse payload for channel ${notification.channel}`,
      );
      return;
    }

    const jobType = notification.channel;
    const entityId =
      (payload.taskId as string) ??
      (payload.turnId as string) ??
      (payload.requestId as string) ??
      "unknown";
    const traceId = (payload.traceId as string) ?? undefined;
    const startTime = Date.now();

    this.inFlightCount++;
    console.log(
      JSON.stringify({
        level: "info",
        process: "worker",
        event: "job_start",
        jobType,
        entityId,
        ...(traceId && { traceId }),
        timestamp: new Date().toISOString(),
      }),
    );

    try {
      await Promise.race([
        handler(payload),
        this.timeout(this.config.jobTimeoutMs, jobType, entityId),
      ]);

      const durationMs = Date.now() - startTime;
      console.log(
        JSON.stringify({
          level: "info",
          process: "worker",
          event: "job_complete",
          jobType,
          entityId,
          ...(traceId && { traceId }),
          durationMs,
          success: true,
          timestamp: new Date().toISOString(),
        }),
      );
    } catch (err) {
      const durationMs = Date.now() - startTime;
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      console.error(
        JSON.stringify({
          level: "error",
          process: "worker",
          event: "job_failed",
          jobType,
          entityId,
          ...(traceId && { traceId }),
          durationMs,
          success: false,
          error: errorMessage,
          timestamp: new Date().toISOString(),
        }),
      );

      // Notify the requesting process of the failure
      await this.notifyFailure(notification.channel, payload, errorMessage);
    } finally {
      this.inFlightCount--;
      this.drainBuffer();
    }
  }

  private timeout(
    ms: number,
    jobType: string,
    entityId: string,
  ): Promise<never> {
    return new Promise((_, reject) => {
      setTimeout(
        () =>
          reject(
            new Error(
              `Job timeout after ${ms}ms (type=${jobType}, entity=${entityId})`,
            ),
          ),
        ms,
      );
    });
  }

  private drainBuffer(): void {
    if (this.draining) return;

    while (
      this.buffer.length > 0 &&
      this.inFlightCount < this.config.maxConcurrentJobs
    ) {
      const next = this.buffer.shift();
      if (next) {
        void this.dispatch(next);
      }
    }
  }

  /** Notify the requesting process of a job failure via pg NOTIFY. */
  private async notifyFailure(
    channel: string,
    payload: JobPayload,
    error: string,
  ): Promise<void> {
    if (!this.client || !this.connected) return;

    // Determine reply channel based on the source channel convention
    // worker:compile_context → execution_engine:job_failed
    // worker:calculate_cost → api_server:job_failed
    const replyChannel =
      (payload.replyChannel as string)?.replace(/:[^:]+$/, ":job_failed") ??
      "execution_engine:job_failed";

    const failurePayload = JSON.stringify({
      channel,
      payload,
      error,
      timestamp: new Date().toISOString(),
    });

    try {
      await this.client.query("SELECT pg_notify($1, $2)", [
        replyChannel,
        failurePayload,
      ]);
    } catch (err) {
      console.error("[job-runner] Failed to send failure notification:", err);
    }
  }

  /** Send a pg NOTIFY with the given channel and payload. */
  async notify(
    channel: string,
    payload: Record<string, unknown>,
  ): Promise<void> {
    if (!this.client || !this.connected) {
      console.warn("[job-runner] Cannot notify: not connected");
      return;
    }
    const json = JSON.stringify(payload);
    await this.client.query("SELECT pg_notify($1, $2)", [channel, json]);
  }
}
