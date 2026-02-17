import { eq, and, sql } from "drizzle-orm";
import {
  thread,
  threadTurn,
  threadMessage,
  repository,
  githubPr,
  workspaceMember,
  account,
} from "@fennec/db";
import type { DB } from "../lib/db";
import { defaultUnixSocketPath } from "@fennec/daemon/shared";
import { writeToUnixSocket } from "@fennec/daemon/runtime";
import { getOrCreateSandboxForThread } from "./sandbox-manager";
import { getInstallationToken } from "./github";
import { compileContext } from "./context-compiler";
import type { TurnProcessorConfig } from "./types";

// ─── Constants ───────────────────────────────────────────────────────────

const DEFAULT_POLL_INTERVAL_MS = 2000;
const DEFAULT_MAX_CONCURRENT = 2; // Separate from task concurrency
const MAX_RETRIES = 3;
const RETRY_DELAYS_MS = [3_000, 10_000, 30_000];

// ─── Turn Processor ─────────────────────────────────────────────────────

const DEFAULT_CONFIG: TurnProcessorConfig = {
  pollIntervalMs: DEFAULT_POLL_INTERVAL_MS,
  maxConcurrentPerWorkspace: DEFAULT_MAX_CONCURRENT,
  daemonToken: process.env.DAEMON_SECRET ?? "",
  defaultModel: "sonnet",
  socketPath: defaultUnixSocketPath,
};

export class TurnProcessor {
  private db: DB;
  private config: TurnProcessorConfig;
  private timer: ReturnType<typeof setInterval> | null = null;
  private processing = false;

  constructor(db: DB, config?: Partial<TurnProcessorConfig>) {
    this.db = db;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  start(): void {
    if (this.timer) return;
    console.log(
      `[turn-processor] Starting (poll=${this.config.pollIntervalMs}ms, maxConcurrent=${this.config.maxConcurrentPerWorkspace}/workspace)`,
    );
    this.timer = setInterval(() => this.tick(), this.config.pollIntervalMs);
    void this.tick();
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      console.log("[turn-processor] Stopped");
    }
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

  /**
   * Resolve repository credentials for a thread's project.
   * Returns { repositoryUrl, branch, githubToken } or empty values if unavailable.
   */
  private async resolveRepoCredentials(
    threadRow: typeof thread.$inferSelect,
  ): Promise<{
    repositoryUrl?: string;
    branch?: string;
    githubToken?: string;
  }> {
    const projectId = threadRow.projectId;
    if (!projectId) return {};

    // Get the first repository linked to the project
    const [repo] = await this.db
      .select()
      .from(repository)
      .where(eq(repository.projectId, projectId))
      .limit(1);

    if (!repo) return {};

    const repoFullName = repo.owner ? `${repo.owner}/${repo.name}` : repo.name;

    // Try to find a GitHub installation ID from a PR linked to this repo
    let githubToken: string | undefined;
    const [prRow] = await this.db
      .select({ installationId: githubPr.installationId })
      .from(githubPr)
      .where(eq(githubPr.repoFullName, repoFullName))
      .limit(1);

    if (prRow?.installationId) {
      try {
        const tokenResult = await getInstallationToken(prRow.installationId);
        githubToken = tokenResult.token;
      } catch (err) {
        console.warn(
          `[turn-processor] Failed to get installation token for ${repoFullName}:`,
          err instanceof Error ? err.message : err,
        );
      }
    }

    // Fallback: use workspace member's GitHub OAuth token
    if (!githubToken && threadRow.workspaceId) {
      const [member] = await this.db
        .select({ userId: workspaceMember.userId })
        .from(workspaceMember)
        .where(eq(workspaceMember.workspaceId, threadRow.workspaceId))
        .limit(1);

      if (member) {
        const [ghAccount] = await this.db
          .select({ accessToken: account.accessToken })
          .from(account)
          .where(
            and(
              eq(account.userId, member.userId),
              eq(account.providerId, "github"),
            ),
          )
          .limit(1);

        if (ghAccount?.accessToken) {
          githubToken = ghAccount.accessToken;
          console.log(
            `[turn-processor] Using GitHub OAuth token for ${repoFullName}`,
          );
        }
      }
    }

    return {
      repositoryUrl: repo.url,
      branch: repo.defaultBranch ?? undefined,
      githubToken,
    };
  }

  private async executeTurn(
    turnRecord: typeof threadTurn.$inferSelect,
    _workspaceId: string,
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

    const [promptMessage] = await this.db
      .select()
      .from(threadMessage)
      .where(eq(threadMessage.id, turnRecord.promptMessageId));

    if (!promptMessage) {
      await this.failTurn(turnRecord.id, `Prompt message not found`);
      return;
    }

    try {
      // Provision sandbox if not already running
      if (threadRow.sandboxStatus !== "running") {
        await this.db
          .update(thread)
          .set({
            sandboxStatus: "booting",
            bootingSubstatus: "Provisioning sandbox...",
          })
          .where(eq(thread.id, threadId));

        // Resolve repo credentials from the thread's project
        const { repositoryUrl, branch, githubToken } =
          await this.resolveRepoCredentials(threadRow);

        await getOrCreateSandboxForThread({
          db: this.db,
          threadId,
          workspaceId: threadRow.workspaceId,
          repositoryUrl,
          branch,
          githubToken,
          onStatusUpdate: async (status, message) => {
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
      const compiledCtx = await compileContext({
        db: this.db,
        workspaceId: threadRow.workspaceId,
        projectId: threadRow.projectId,
        threadId,
      });

      // Map permission mode to daemon protocol
      const daemonPermissionMode =
        turnRecord.permissionMode === "full" ? "allowAll" : "plan";

      // Send to daemon via Unix socket
      const message = JSON.stringify({
        type: "claude",
        token: this.config.daemonToken,
        prompt: promptMessage.content,
        model: turnRecord.model ?? this.config.defaultModel,
        agent: "claudeCode",
        sessionId: threadRow.sessionId,
        threadId,
        threadChatId: turnRecord.id,
        permissionMode: daemonPermissionMode,
        systemPrompt: compiledCtx.systemPrompt,
        mcpConfigPath: "/home/user/.fennec/mcp.json",
      });

      await writeToUnixSocket({
        unixSocketPath: this.config.socketPath,
        dataStr: message,
        timeout: 5000,
      });

      console.log(
        `[turn-processor] Turn ${turnRecord.id} sent to daemon (mode=${turnRecord.permissionMode})`,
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
