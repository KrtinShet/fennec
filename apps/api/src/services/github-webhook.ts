import { eq, and } from "drizzle-orm";
import {
  githubPr,
  githubCheckRun,
  thread,
  threadMessage,
  repository,
  project,
} from "@fennec/db";
import type { DB } from "../lib/db";
import { getWebhookMappingsByEventType } from "./webhook-flow";
import { executeFlow } from "./flow-engine";

// ─── @fennec Mention Detection ──────────────────────────────────────────────

const FENNEC_MENTION_REGEX = /@fennec\b\s*(.*)/is;

export function extractFennecMention(
  body: string,
): { mentioned: true; message: string } | { mentioned: false } {
  const match = body.match(FENNEC_MENTION_REGEX);
  if (!match) return { mentioned: false };
  return { mentioned: true, message: match[1].trim() };
}

// ─── PR Event Handlers ─────────────────────────────────────────────────────

interface PrEventPayload {
  action: string;
  number: number;
  pull_request: {
    number: number;
    title: string;
    body: string | null;
    state: string;
    merged: boolean;
    draft: boolean;
    head: { ref: string; sha: string };
    base: { ref: string };
    html_url: string;
  };
  repository: { full_name: string };
  installation: { id: number };
}

export async function handlePullRequestEvent({
  db,
  payload,
}: {
  db: DB;
  payload: PrEventPayload;
}) {
  const { action, pull_request: pr, repository, installation } = payload;
  const repoFullName = repository.full_name;

  switch (action) {
    case "opened": {
      // Try to find a thread matching the head branch
      const matchingThread = await findThreadByBranch(db, pr.head.ref);

      const [row] = await db
        .insert(githubPr)
        .values({
          threadId: matchingThread?.id ?? null,
          prNumber: pr.number,
          title: pr.title,
          body: pr.body,
          state: "open",
          headBranch: pr.head.ref,
          baseBranch: pr.base.ref,
          htmlUrl: pr.html_url,
          draft: pr.draft,
          installationId: installation.id,
          repoFullName,
        })
        .returning();
      console.log(
        `[github-webhook] PR #${pr.number} opened on ${repoFullName}`,
      );
      return row;
    }

    case "closed": {
      const state = payload.pull_request.merged ? "merged" : "closed";
      const [row] = await db
        .update(githubPr)
        .set({ state })
        .where(
          and(
            eq(githubPr.prNumber, pr.number),
            eq(githubPr.repoFullName, repoFullName),
          ),
        )
        .returning();
      console.log(
        `[github-webhook] PR #${pr.number} ${state} on ${repoFullName}`,
      );
      return row;
    }

    case "reopened": {
      const [row] = await db
        .update(githubPr)
        .set({ state: "open" })
        .where(
          and(
            eq(githubPr.prNumber, pr.number),
            eq(githubPr.repoFullName, repoFullName),
          ),
        )
        .returning();
      console.log(
        `[github-webhook] PR #${pr.number} reopened on ${repoFullName}`,
      );
      return row;
    }

    default:
      console.log(
        `[github-webhook] Unhandled PR action: ${action} for PR #${pr.number}`,
      );
      return null;
  }
}

// ─── Comment Event Handlers ─────────────────────────────────────────────────

interface CommentEventPayload {
  action: string;
  comment: {
    body: string;
    user: { login: string };
    html_url: string;
  };
  issue?: {
    number: number;
    title: string;
    body: string | null;
    pull_request?: { url: string };
  };
  pull_request?: {
    number: number;
    title: string;
    body: string | null;
    head: { ref: string };
  };
  repository: { full_name: string };
  installation: { id: number };
}

export interface FennecMentionResult {
  message: string;
  prNumber: number;
  prTitle: string;
  repoFullName: string;
  commentUrl: string;
  installationId: number;
}

export function handleCommentEvent({
  payload,
}: {
  payload: CommentEventPayload;
}): FennecMentionResult | null {
  if (payload.action !== "created") return null;

  const mention = extractFennecMention(payload.comment.body);
  if (!mention.mentioned) return null;

  const prNumber = payload.pull_request?.number ?? payload.issue?.number ?? 0;
  const prTitle = payload.pull_request?.title ?? payload.issue?.title ?? "";

  console.log(
    `[github-webhook] @fennec mentioned in comment on #${prNumber} by ${payload.comment.user.login}`,
  );

  return {
    message: mention.message,
    prNumber,
    prTitle,
    repoFullName: payload.repository.full_name,
    commentUrl: payload.comment.html_url,
    installationId: payload.installation.id,
  };
}

// ─── Check Run Event Handlers ───────────────────────────────────────────────

interface CheckRunEventPayload {
  action: string;
  check_run: {
    id: number;
    name: string;
    status: "queued" | "in_progress" | "completed";
    conclusion: string | null;
    head_sha: string;
    html_url: string;
    check_suite: { head_branch: string | null };
  };
  repository: { full_name: string };
  installation: { id: number };
}

export async function handleCheckRunEvent({
  db,
  payload,
}: {
  db: DB;
  payload: CheckRunEventPayload;
}) {
  const { action, check_run: cr } = payload;
  const headBranch = cr.check_suite.head_branch;

  switch (action) {
    case "created": {
      const matchingThread = headBranch
        ? await findThreadByBranch(db, headBranch)
        : null;

      const [row] = await db
        .insert(githubCheckRun)
        .values({
          threadId: matchingThread?.id ?? null,
          checkRunId: cr.id,
          name: cr.name,
          status: cr.status,
          conclusion: cr.conclusion,
          headSha: cr.head_sha,
          htmlUrl: cr.html_url,
        })
        .returning();
      console.log(`[github-webhook] Check run "${cr.name}" created`);
      return row;
    }

    case "completed":
    case "rerequested": {
      const [row] = await db
        .update(githubCheckRun)
        .set({
          status: cr.status,
          conclusion: cr.conclusion,
        })
        .where(eq(githubCheckRun.checkRunId, cr.id))
        .returning();
      console.log(
        `[github-webhook] Check run "${cr.name}" ${action}: ${cr.conclusion ?? cr.status}`,
      );
      return row;
    }

    default:
      console.log(`[github-webhook] Unhandled check_run action: ${action}`);
      return null;
  }
}

// ─── Thread Creation from @fennec Mentions ─────────────────────────────────

export async function createThreadFromMention({
  db,
  mention,
}: {
  db: DB;
  mention: FennecMentionResult;
}): Promise<{ threadId: string } | null> {
  // Parse owner/name from repoFullName (e.g. "octocat/hello-world")
  const parts = mention.repoFullName.split("/");
  if (parts.length < 2 || !parts[0] || !parts[1]) {
    console.warn(
      `[github-webhook] Invalid repoFullName format: "${mention.repoFullName}", expected "owner/name"`,
    );
    return null;
  }
  const [owner, name] = parts;

  // Find the repository by owner + name, joined with project for workspaceId
  const [repo] = await db
    .select({
      id: repository.id,
      projectId: repository.projectId,
      workspaceId: project.workspaceId,
    })
    .from(repository)
    .innerJoin(project, eq(repository.projectId, project.id))
    .where(and(eq(repository.owner, owner), eq(repository.name, name)))
    .limit(1);

  if (!repo) {
    console.warn(
      `[github-webhook] No repository found for ${mention.repoFullName}, skipping thread creation`,
    );
    return null;
  }

  const title = mention.message
    ? mention.message.slice(0, 120)
    : `Fix request from PR #${mention.prNumber}`;

  const [newThread] = await db
    .insert(thread)
    .values({
      title,
      projectId: repo.projectId,
      workspaceId: repo.workspaceId,
      status: "awaiting_input",
    })
    .returning();

  await db.insert(threadMessage).values({
    threadId: newThread.id,
    role: "user",
    content:
      mention.message ||
      `@fennec mentioned on PR #${mention.prNumber}: ${mention.prTitle}`,
    source: "system",
    metadata: {
      origin: "github_comment",
      commentUrl: mention.commentUrl,
      prNumber: mention.prNumber,
      prTitle: mention.prTitle,
      repoFullName: mention.repoFullName,
      installationId: mention.installationId,
    },
  });

  console.log(
    `[github-webhook] Created thread ${newThread.id} from @fennec mention on ${mention.repoFullName}#${mention.prNumber}`,
  );

  return { threadId: newThread.id };
}

// ─── Helpers ────────────────────────────────────────────────────────────────

async function findThreadByBranch(db: DB, branchName: string) {
  // Threads don't have a branch column directly, but PRs link to threads.
  // Look for an existing github_pr with this head branch that has a threadId.
  const [prRow] = await db
    .select({ threadId: githubPr.threadId })
    .from(githubPr)
    .where(eq(githubPr.headBranch, branchName))
    .limit(1);

  if (prRow?.threadId) {
    const [t] = await db
      .select()
      .from(thread)
      .where(eq(thread.id, prRow.threadId))
      .limit(1);
    return t ?? null;
  }

  return null;
}

// ─── Webhook-to-Flow Bridge ─────────────────────────────────────────────────

export async function triggerFlowsFromWebhook({
  db,
  workspaceId,
  eventType,
  eventData,
}: {
  db: DB;
  workspaceId: string;
  eventType: string;
  eventData: Record<string, unknown>;
}): Promise<void> {
  // Find all enabled webhook-flow mappings for this event type
  const mappings = await getWebhookMappingsByEventType({
    db,
    workspaceId,
    eventType,
  });

  if (!mappings.length) {
    return; // No flows configured for this event
  }

  // Trigger each mapped flow
  for (const mapping of mappings) {
    try {
      await executeFlow({
        db,
        flowId: mapping.flowId,
        triggeredBy: `webhook:${eventType}`,
        input: {
          workspaceId,
          eventType,
          eventData,
          webhookMappingId: mapping.id,
          ...eventData,
        },
      });
      console.log(
        `[github-webhook] Triggered flow ${mapping.flowId} for event ${eventType}`,
      );
    } catch (error) {
      console.error(
        `[github-webhook] Failed to trigger flow ${mapping.flowId} for event ${eventType}:`,
        error instanceof Error ? error.message : String(error),
      );
    }
  }
}
