import { Hono } from "hono";
import { getDb } from "../lib/db";
import { verifyWebhookSignature } from "../services/github";
import {
  handlePullRequestEvent,
  handleCommentEvent,
  handleCheckRunEvent,
  createThreadFromMention,
  triggerFlowsFromWebhook,
} from "../services/github-webhook";
import { repository, project } from "@fennec/db";
import { eq, and } from "drizzle-orm";

const router = new Hono();

router.post("/webhooks/github", async (c) => {
  const secret = process.env.GITHUB_APP_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[github-webhook] GITHUB_APP_WEBHOOK_SECRET not configured");
    return c.json({ error: "Webhook not configured" }, 500);
  }

  // Read raw body for signature verification
  const rawBody = await c.req.text();
  const signature = c.req.header("x-hub-signature-256") ?? "";

  if (!verifyWebhookSignature(rawBody, signature, secret)) {
    console.warn("[github-webhook] Invalid webhook signature");
    return c.json({ error: "Invalid signature" }, 401);
  }

  const eventType = c.req.header("x-github-event");
  if (!eventType) {
    return c.json({ error: "Missing X-GitHub-Event header" }, 400);
  }

  // Accept immediately, process async
  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return c.json({ error: "Invalid JSON payload" }, 400);
  }
  const db = getDb();

  // Fire-and-forget: process event asynchronously
  processEvent(db, eventType, payload).catch((err) => {
    console.error("[github-webhook] Failed to process event:", {
      eventType,
      error: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    });
  });

  return c.json({ received: true }, 200);
});

async function processEvent(
  db: ReturnType<typeof getDb>,
  eventType: string,
  payload: any,
) {
  // Process standard event handlers
  switch (eventType) {
    case "pull_request":
      await handlePullRequestEvent({ db, payload });
      break;

    case "issue_comment":
    case "pull_request_review_comment": {
      const mention = handleCommentEvent({ payload });
      if (mention) {
        await createThreadFromMention({ db, mention });
      }
      break;
    }

    case "check_run":
      await handleCheckRunEvent({ db, payload });
      break;

    default:
      console.log(`[github-webhook] Unhandled event type: ${eventType}`);
  }

  // After processing standard handlers, check for webhook-flow mappings
  await triggerFlowsForEvent(db, eventType, payload);
}

async function triggerFlowsForEvent(
  db: ReturnType<typeof getDb>,
  eventType: string,
  payload: any,
) {
  // Extract repository info from payload
  const repoFullName = payload.repository?.full_name;
  if (!repoFullName) {
    return; // No repository info, can't determine workspace
  }

  const [owner, name] = repoFullName.split("/");
  if (!owner || !name) {
    return;
  }

  // Find the repository and its workspace
  const [repo] = await db
    .select({
      workspaceId: project.workspaceId,
    })
    .from(repository)
    .innerJoin(project, eq(repository.projectId, project.id))
    .where(and(eq(repository.owner, owner), eq(repository.name, name)))
    .limit(1);

  if (!repo) {
    return; // Repository not found in our system
  }

  // Build event-specific data
  const eventData = buildEventData(eventType, payload);

  // Trigger flows mapped to this event
  await triggerFlowsFromWebhook({
    db,
    workspaceId: repo.workspaceId,
    eventType: `github.${eventType}`,
    eventData,
  });
}

function buildEventData(
  eventType: string,
  payload: any,
): Record<string, unknown> {
  const baseData = {
    repository: payload.repository?.full_name,
    sender: payload.sender?.login,
  };

  switch (eventType) {
    case "pull_request":
      return {
        ...baseData,
        action: payload.action,
        prNumber: payload.pull_request?.number,
        prTitle: payload.pull_request?.title,
        prState: payload.pull_request?.state,
        headBranch: payload.pull_request?.head?.ref,
        baseBranch: payload.pull_request?.base?.ref,
        author: payload.pull_request?.user?.login,
      };

    case "push":
      return {
        ...baseData,
        ref: payload.ref,
        before: payload.before,
        after: payload.after,
        commits: payload.commits?.length ?? 0,
      };

    case "issue_comment":
    case "pull_request_review_comment":
      return {
        ...baseData,
        action: payload.action,
        commentBody: payload.comment?.body,
        commentAuthor: payload.comment?.user?.login,
        issueNumber: payload.issue?.number,
      };

    case "check_run":
      return {
        ...baseData,
        action: payload.action,
        checkRunName: payload.check_run?.name,
        checkRunStatus: payload.check_run?.status,
        checkRunConclusion: payload.check_run?.conclusion,
      };

    default:
      return baseData;
  }
}

export { router as githubWebhookRoutes };
