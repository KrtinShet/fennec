import { Hono } from "hono";
import { getDb } from "../lib/db";
import { verifyWebhookSignature } from "../services/github";
import {
  handlePullRequestEvent,
  handleCommentEvent,
  handleCheckRunEvent,
  createThreadFromMention,
} from "../services/github-webhook";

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
}

export { router as githubWebhookRoutes };
