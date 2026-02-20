import { eq, and, sql } from "drizzle-orm";
import { thread, threadTurn, threadMessage, credential } from "@fennec/db";
import type { DB } from "../lib/db";
import { getOrCreateSandboxForThread } from "./sandbox-manager";
import { compileContext } from "./context-compiler";
import { resolveRepoCredentials } from "../lib/resolve-repo-credentials";
import { sendExecutionRequest } from "../lib/gateway-client";
import type { ExecutionRequest } from "@fennec/types";
import { SpanName, SpanAttr, AGENT_PROVIDER_CONFIGS } from "@fennec/types";
import type { AgentProvider } from "@fennec/types";
import * as executionContextService from "./execution-context";
import type { TurnProcessorConfig } from "./types";
import { getEventBus } from "../lib/event-bus";
import { channelFor } from "@fennec/realtime";
import type { TurnCreatedEvent } from "@fennec/realtime";
import type { Unsubscribe } from "@fennec/realtime";
import { tracer, withSpan } from "../lib/telemetry";
import { getSetting } from "./settings";
import { getDecryptedCredential } from "./credentials";

// ─── Constants ───────────────────────────────────────────────────────────

const DEFAULT_POLL_INTERVAL_MS = 30_000;
const DEFAULT_MAX_CONCURRENT = 2; // Separate from task concurrency
const MAX_RETRIES = 3;
const RETRY_DELAYS_MS = [3_000, 10_000, 30_000];

// ─── Turn Processor ─────────────────────────────────────────────────────

const DEFAULT_CONFIG: TurnProcessorConfig = {
  pollIntervalMs: DEFAULT_POLL_INTERVAL_MS,
  maxConcurrentPerWorkspace: DEFAULT_MAX_CONCURRENT,
  defaultModel: "sonnet",
};

export class TurnProcessor {
  private db: DB;
  private config: TurnProcessorConfig;
  private timer: ReturnType<typeof setInterval> | null = null;
  private processing = false;
  private unsubscribe: Unsubscribe | null = null;

  constructor(db: DB, config?: Partial<TurnProcessorConfig>) {
    this.db = db;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  start(): void {
    if (this.timer) return;
    console.log(
      `[turn-processor] Starting (event-driven + fallback poll=${this.config.pollIntervalMs}ms, maxConcurrent=${this.config.maxConcurrentPerWorkspace}/workspace)`,
    );

    // Primary dispatch: subscribe to turn_created events via event bus
    try {
      const eventBus = getEventBus();
      void eventBus.subscribeFromPg(channelFor("turns"));
      this.unsubscribe = eventBus.subscribe(
        "turn_created",
        async (event: TurnCreatedEvent) => {
          this.handleTurnCreated(event);
        },
      );
      console.log("[turn-processor] Subscribed to turn_created events");
    } catch (err) {
      console.error(
        "[turn-processor] Failed to subscribe to events, relying on fallback poll:",
        err,
      );
    }

    // Safety fallback poll — primary dispatch via event bus
    this.timer = setInterval(() => this.tick(), this.config.pollIntervalMs);
    void this.tick();
  }

  stop(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      console.log("[turn-processor] Stopped");
    }
  }

  /** Handle a turn_created event — dispatch directly to the workspace. */
  private handleTurnCreated(event: TurnCreatedEvent): void {
    const elapsed = event.payload.publishedAt
      ? Date.now() - event.payload.publishedAt
      : -1;
    console.log(
      `[turn-processor] Turn picked up from event in ${elapsed}ms (turn=${event.payload.turnId})`,
    );
    void this.processWorkspace(event.payload.workspaceId).catch((err) => {
      console.error(
        `[turn-processor] Error processing workspace from event:`,
        err,
      );
    });
  }

  private async tick(): Promise<void> {
    if (this.processing) return;
    this.processing = true;
    try {
      // Only pick up turns that are ready (retryAfter is null or in the past)
      const workspaces = await this.db.execute(sql`
        SELECT DISTINCT t.workspace_id
        FROM thread_turn tt
        JOIN thread t ON tt.thread_id = t.id
        WHERE tt.status = 'pending'
          AND (tt.retry_after IS NULL OR tt.retry_after <= NOW())
      `);

      for (const row of workspaces as unknown as Array<{
        workspace_id: string;
      }>) {
        await this.processWorkspace(row.workspace_id);
      }
    } catch (err) {
      console.error("[turn-processor] Tick error:", err);
    } finally {
      this.processing = false;
    }
  }

  private async processWorkspace(workspaceId: string): Promise<void> {
    const activeCount = await this.getActiveCount(workspaceId);
    const availableSlots = this.config.maxConcurrentPerWorkspace - activeCount;
    if (availableSlots <= 0) return;

    const claimedTurns = await this.claimTurns(workspaceId, availableSlots);

    for (const claimed of claimedTurns) {
      void this.executeTurn(claimed, workspaceId).catch((err) => {
        console.error(
          `[turn-processor] Error executing turn ${claimed.id}:`,
          err,
        );
      });
    }
  }

  private async getActiveCount(workspaceId: string): Promise<number> {
    const result = await this.db.execute(sql`
      SELECT count(*) as count
      FROM thread_turn tt
      JOIN thread t ON tt.thread_id = t.id
      WHERE t.workspace_id = ${workspaceId}
        AND tt.status = 'processing'
    `);
    return Number(
      (result as unknown as Array<{ count: number }>)[0]?.count ?? 0,
    );
  }

  private async claimTurns(
    workspaceId: string,
    limit: number,
  ): Promise<Array<typeof threadTurn.$inferSelect>> {
    // Raw SQL returns snake_case columns; map to camelCase to match Drizzle types
    // Skip turns that are waiting for retry (retry_after > NOW())
    const rows = await this.db.execute(sql`
      UPDATE thread_turn
      SET status = 'processing', updated_at = NOW()
      WHERE id IN (
        SELECT tt.id FROM thread_turn tt
        JOIN thread t ON tt.thread_id = t.id
        WHERE t.workspace_id = ${workspaceId}
          AND tt.status = 'pending'
          AND (tt.retry_after IS NULL OR tt.retry_after <= NOW())
        ORDER BY tt.created_at ASC
        LIMIT ${limit}
        FOR UPDATE OF tt SKIP LOCKED
      )
      RETURNING *
    `);
    // Map snake_case DB columns to camelCase for TypeScript
    return ((rows as unknown as Array<Record<string, unknown>>) ?? []).map(
      (row) => ({
        id: row.id as string,
        threadId: row.thread_id as string,
        status: row.status as "pending" | "processing" | "completed" | "failed",
        promptMessageId: row.prompt_message_id as string,
        permissionMode: row.permission_mode as "plan" | "full",
        model: row.model as string,
        retryCount: (row.retry_count as number) ?? 0,
        retryAfter: (row.retry_after as Date) ?? null,
        errorMessage: (row.error_message as string) ?? null,
        failedAt: row.failed_at as Date | null,
        createdAt: row.created_at as Date,
        updatedAt: row.updated_at as Date,
      }),
    ) as Array<typeof threadTurn.$inferSelect>;
  }

  private async executeTurn(
    turnRecord: typeof threadTurn.$inferSelect,
    _workspaceId: string,
  ): Promise<void> {
    return tracer.startActiveSpan(SpanName.TURN_CREATE, async (rootSpan) => {
      rootSpan.setAttributes({
        [SpanAttr.TURN_ID]: turnRecord.id,
        [SpanAttr.THREAD_ID]: turnRecord.threadId,
        [SpanAttr.WORKSPACE_ID]: _workspaceId,
        [SpanAttr.AGENT_MODEL]: turnRecord.model,
        [SpanAttr.PERMISSION_MODE]: turnRecord.permissionMode,
        [SpanAttr.RETRY_COUNT]: turnRecord.retryCount ?? 0,
      });
      try {
        await this._executeTurnInner(turnRecord, _workspaceId, rootSpan);
        rootSpan.setStatus({ code: 1 /* OK */ });
      } catch (err) {
        rootSpan.setStatus({
          code: 2 /* ERROR */,
          message: err instanceof Error ? err.message : String(err),
        });
        rootSpan.recordException(err as Error);
        throw err;
      } finally {
        rootSpan.end();
      }
    });
  }

  private async _executeTurnInner(
    turnRecord: typeof threadTurn.$inferSelect,
    _workspaceId: string,
    _rootSpan: import("@opentelemetry/api").Span,
  ): Promise<void> {
    const threadId = turnRecord.threadId;

    const [threadRow] = await this.db
      .select()
      .from(thread)
      .where(eq(thread.id, threadId));

    if (!threadRow) {
      await this.failTurn(turnRecord.id, `Thread ${threadId} not found`);
      return;
    }

    // Fetch the primary execution context for this thread (if it exists).
    // During migration, threadId is used as conversationId since IDs map 1:1.
    const execCtx = await executionContextService.getPrimaryExecutionContext({
      db: this.db,
      conversationId: threadId,
    });

    // Check if locked by the queue processor (task execution).
    // Prefer execution_context lock check; fall back to thread row.
    const lockedBy = execCtx?.lockedBy ?? threadRow.lockedBy;
    if (lockedBy) {
      console.log(
        `[turn-processor] Thread ${threadId} is locked by ${lockedBy}, re-queuing turn ${turnRecord.id}`,
      );
      await this.db
        .update(threadTurn)
        .set({ status: "pending" })
        .where(eq(threadTurn.id, turnRecord.id));
      return;
    }

    const [promptMessage] = await this.db
      .select()
      .from(threadMessage)
      .where(eq(threadMessage.id, turnRecord.promptMessageId));

    if (!promptMessage) {
      await this.failTurn(turnRecord.id, `Prompt message not found`);
      return;
    }

    try {
      // Determine sandbox status: prefer execution_context, fall back to thread
      const currentSandboxStatus =
        execCtx?.sandboxStatus ?? threadRow.sandboxStatus;

      // Provision sandbox if not already running
      if (currentSandboxStatus !== "running") {
        // Update sandbox status on execution_context if available, else thread
        if (execCtx) {
          await executionContextService.updateExecutionContextStatus({
            db: this.db,
            id: execCtx.id,
            sandboxStatus: "booting",
            bootingSubstatus: "Provisioning sandbox...",
          });
        } else {
          await this.db
            .update(thread)
            .set({
              sandboxStatus: "booting",
              bootingSubstatus: "Provisioning sandbox...",
            })
            .where(eq(thread.id, threadId));
        }

        // Resolve repo credentials from the thread's project
        const { repositoryUrl, branch, githubToken } =
          await resolveRepoCredentials(this.db, threadRow);

        await getOrCreateSandboxForThread({
          db: this.db,
          threadId,
          workspaceId: threadRow.workspaceId,
          repositoryUrl,
          branch,
          githubToken,
          onStatusUpdate: async (status, message) => {
            if (execCtx) {
              await executionContextService.updateExecutionContextStatus({
                db: this.db,
                id: execCtx.id,
                sandboxStatus: status,
                bootingSubstatus: message ?? undefined,
              });
            }
            // Always update thread too for backward compat
            await this.db
              .update(thread)
              .set({
                sandboxStatus: status,
                bootingSubstatus: message ?? null,
              })
              .where(eq(thread.id, threadId));
          },
        });
      }

      // Compile context for dynamic system prompt
      const compiledCtx = await withSpan(SpanName.TURN_COMPILE_CONTEXT, () =>
        compileContext({
          db: this.db,
          workspaceId: threadRow.workspaceId,
          projectId: threadRow.projectId,
          threadId,
        }),
      );

      // Map permission mode to gateway protocol
      const gatewayPermissionMode: ExecutionRequest["permissionMode"] =
        turnRecord.permissionMode === "full" ? "allowAll" : "plan";

      // Prefer sessionId from execution_context, fall back to thread
      const sessionId = execCtx?.sessionId ?? threadRow.sessionId;

      // Resolve provider-specific env vars (base URL + auth token)
      const agentProvider =
        ((await getSetting({
          db: this.db,
          workspaceId: threadRow.workspaceId,
          key: "agent.provider",
        })) as AgentProvider | null) ?? "claude";
      const providerConfig = AGENT_PROVIDER_CONFIGS[agentProvider];

      let providerEnvVars: Record<string, string> = {};
      if (providerConfig.baseUrl && providerConfig.envTokenKey) {
        const decryptedKey = await getDecryptedCredential({
          db: this.db,
          workspaceId: threadRow.workspaceId,
          provider: agentProvider,
        });

        if (decryptedKey) {
          providerEnvVars = {
            ANTHROPIC_BASE_URL: providerConfig.baseUrl,
            [providerConfig.envTokenKey]: decryptedKey,
          } as Record<string, string>;
        }
      }

      // Send to gateway via HTTP
      const execRequest: ExecutionRequest = {
        requestId: turnRecord.id,
        threadId,
        turnId: turnRecord.id,
        taskId: null,
        workspaceId: threadRow.workspaceId,
        sandboxId: execCtx?.sandboxId ?? threadRow.sandboxId ?? "",
        sessionId: sessionId,
        model: (turnRecord.model ??
          this.config.defaultModel) as ExecutionRequest["model"],
        systemPrompt: compiledCtx.systemPrompt ?? "",
        userMessage: promptMessage.content,
        permissionMode: gatewayPermissionMode,
        mcpConfig: null,
        envVars: providerEnvVars,
        resumeSession: !!sessionId,
      };

      await withSpan(SpanName.TURN_DISPATCH_AGENT, () =>
        sendExecutionRequest(execRequest),
      );

      console.log(
        `[turn-processor] Turn ${turnRecord.id} sent to gateway (mode=${turnRecord.permissionMode})`,
      );
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Unknown error";

      if (isAuthError(err)) {
        await this.failTurn(turnRecord.id, `Auth error: ${errorMsg}`);
        return;
      }

      await this.handleRetry(turnRecord, errorMsg);
    }
  }

  private async handleRetry(
    turnRecord: typeof threadTurn.$inferSelect,
    errorMsg: string,
  ): Promise<void> {
    const retryCount = turnRecord.retryCount ?? 0;

    if (retryCount >= MAX_RETRIES) {
      await this.failTurn(
        turnRecord.id,
        `Max retries exceeded. Last error: ${errorMsg}`,
      );
      return;
    }

    const delayMs =
      RETRY_DELAYS_MS[retryCount] ??
      RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1]!;
    const retryAfter = new Date(Date.now() + delayMs);

    console.log(
      `[turn-processor] Turn ${turnRecord.id} retry ${retryCount + 1}/${MAX_RETRIES} after ${delayMs}ms`,
    );

    await this.db
      .update(threadTurn)
      .set({
        status: "pending",
        retryCount: retryCount + 1,
        retryAfter,
        errorMessage: errorMsg,
      })
      .where(eq(threadTurn.id, turnRecord.id));
  }

  private async failTurn(turnId: string, errorMessage: string): Promise<void> {
    await this.db
      .update(threadTurn)
      .set({
        status: "failed",
        errorMessage,
        failedAt: new Date(),
      })
      .where(eq(threadTurn.id, turnId));
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────

function isAuthError(err: unknown): boolean {
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return (
      msg.includes("unauthorized") ||
      msg.includes("forbidden") ||
      msg.includes("auth") ||
      msg.includes("401") ||
      msg.includes("403")
    );
  }
  return false;
}

// ─── Singleton ───────────────────────────────────────────────────────────

let _turnProcessor: TurnProcessor | null = null;

export function getTurnProcessor(db: DB): TurnProcessor {
  if (!_turnProcessor) {
    _turnProcessor = new TurnProcessor(db);
  }
  return _turnProcessor;
}
