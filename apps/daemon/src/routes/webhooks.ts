/**
 * Webhook routes — ingest events from Slack, Discord, GitHub, and generic sources.
 *
 * POST /api/webhooks/slack/events    — Slack event subscription
 * POST /api/webhooks/slack/commands  — Slack slash commands
 * POST /api/webhooks/discord         — Discord interaction webhook
 * POST /api/webhooks/github          — GitHub webhook (issues, PR comments as feedback)
 * POST /api/webhooks/generic         — Generic webhook for custom integrations
 */

import { Hono } from "hono";
import type {
  SlackEvent,
  SlackSlashCommand,
} from "../integrations/slack-bot.js";
import type { createSlackBot } from "../integrations/slack-bot.js";
import type { DiscordInteraction } from "../integrations/discord-bot.js";
import type { createDiscordBot } from "../integrations/discord-bot.js";
import type { RawFeedback, ProcessedFeedback } from "../services/feedback-pipeline.js";

// ── Dependencies ─────────────────────────────────────────

export interface WebhookRouteDeps {
  slackBot?: ReturnType<typeof createSlackBot>;
  discordBot?: ReturnType<typeof createDiscordBot>;
  feedbackPipeline: {
    ingest(feedback: RawFeedback): Promise<ProcessedFeedback>;
  };
  log: {
    info(msg: string, ...args: unknown[]): void;
    error(msg: string, ...args: unknown[]): void;
    warn(msg: string, ...args: unknown[]): void;
  };
}

// ── Routes ───────────────────────────────────────────────

export function webhookRoutes(deps: WebhookRouteDeps): Hono {
  const app = new Hono();

  // ── Slack Events ────────────────────────────────────────

  app.post("/api/webhooks/slack/events", async (c) => {
    if (!deps.slackBot) {
      return c.json({ error: "Slack integration not configured" }, 503);
    }

    // Verify signature
    const timestamp = c.req.header("x-slack-request-timestamp") ?? "";
    const signature = c.req.header("x-slack-signature") ?? "";
    const rawBody = await c.req.text();

    if (
      timestamp &&
      signature &&
      !deps.slackBot.verifySignature(timestamp, rawBody, signature)
    ) {
      return c.json({ error: "Invalid signature" }, 401);
    }

    let event: SlackEvent;
    try {
      event = JSON.parse(rawBody) as SlackEvent;
    } catch {
      return c.json({ error: "Invalid JSON" }, 400);
    }

    const result = await deps.slackBot.handleEvent(event);
    return c.json(result.body, result.statusCode as 200);
  });

  // ── Slack Slash Commands ────────────────────────────────

  app.post("/api/webhooks/slack/commands", async (c) => {
    if (!deps.slackBot) {
      return c.json({ error: "Slack integration not configured" }, 503);
    }

    // Verify signature
    const timestamp = c.req.header("x-slack-request-timestamp") ?? "";
    const signature = c.req.header("x-slack-signature") ?? "";
    const rawBody = await c.req.text();

    if (
      timestamp &&
      signature &&
      !deps.slackBot.verifySignature(timestamp, rawBody, signature)
    ) {
      return c.json({ error: "Invalid signature" }, 401);
    }

    // Slack slash commands come as form-encoded data
    const params = new URLSearchParams(rawBody);
    const command: SlackSlashCommand = {
      command: params.get("command") ?? "",
      text: params.get("text") ?? "",
      response_url: params.get("response_url") ?? "",
      user_id: params.get("user_id") ?? "",
      user_name: params.get("user_name") ?? "",
      channel_id: params.get("channel_id") ?? "",
      channel_name: params.get("channel_name") ?? "",
      team_id: params.get("team_id") ?? "",
      trigger_id: params.get("trigger_id") ?? "",
    };

    const result = await deps.slackBot.handleSlashCommand(command);
    return c.json(result.body, result.statusCode as 200);
  });

  // ── Discord Interaction ─────────────────────────────────

  app.post("/api/webhooks/discord", async (c) => {
    if (!deps.discordBot) {
      return c.json({ error: "Discord integration not configured" }, 503);
    }

    let interaction: DiscordInteraction;
    try {
      interaction = await c.req.json();
    } catch {
      return c.json({ error: "Invalid JSON" }, 400);
    }

    const result = await deps.discordBot.handleInteraction(interaction);
    return c.json(result);
  });

  // ── GitHub Webhook ──────────────────────────────────────

  app.post("/api/webhooks/github", async (c) => {
    const eventType = c.req.header("x-github-event") ?? "";

    let payload: Record<string, unknown>;
    try {
      payload = await c.req.json();
    } catch {
      return c.json({ error: "Invalid JSON" }, 400);
    }

    // Only process issue comments and PR comments as feedback
    if (
      eventType !== "issue_comment" &&
      eventType !== "pull_request_review_comment" &&
      eventType !== "issues"
    ) {
      return c.json({ ok: true, skipped: true });
    }

    const action = payload["action"] as string | undefined;
    if (action !== "created" && action !== "opened") {
      return c.json({ ok: true, skipped: true });
    }

    const comment = payload["comment"] as
      | { body?: string; user?: { login?: string } }
      | undefined;
    const issue = payload["issue"] as
      | { title?: string; body?: string; number?: number; user?: { login?: string } }
      | undefined;
    const repo = payload["repository"] as
      | { full_name?: string }
      | undefined;

    let content: string;
    let title: string | undefined;
    let metadata: Record<string, unknown>;

    if (eventType === "issues" && issue) {
      content = issue.body ?? "";
      title = issue.title;
      metadata = {
        githubEvent: eventType,
        githubRepo: repo?.full_name,
        githubIssueNumber: issue.number,
        githubUser: issue.user?.login,
      };
    } else if (comment) {
      content = comment.body ?? "";
      metadata = {
        githubEvent: eventType,
        githubRepo: repo?.full_name,
        githubIssueNumber: (issue as Record<string, unknown> | undefined)?.["number"],
        githubUser: comment.user?.login,
      };
    } else {
      return c.json({ ok: true, skipped: true });
    }

    if (!content.trim()) {
      return c.json({ ok: true, skipped: true });
    }

    try {
      const result = await deps.feedbackPipeline.ingest({
        projectId: "default",
        source: "github",
        content,
        title,
        metadata,
      });

      return c.json({
        ok: true,
        feedbackId: result.item.id,
        category: result.classification.category,
      });
    } catch (err) {
      deps.log.error("Failed to process GitHub webhook", err);
      return c.json({ error: "processing_failed" }, 500);
    }
  });

  // ── Generic Webhook ─────────────────────────────────────

  app.post("/api/webhooks/generic", async (c) => {
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "Invalid JSON" }, 400);
    }

    const content = (body["content"] ?? body["text"] ?? body["message"]) as
      | string
      | undefined;
    if (!content || typeof content !== "string" || !content.trim()) {
      return c.json(
        { error: "Missing required field: content, text, or message" },
        400,
      );
    }

    const projectId = (body["projectId"] ?? body["project_id"] ?? "default") as string;
    const source = (body["source"] ?? "api") as "api";
    const title = body["title"] as string | undefined;
    const metadata = (body["metadata"] ?? {}) as Record<string, unknown>;

    try {
      const result = await deps.feedbackPipeline.ingest({
        projectId,
        source,
        content,
        title,
        metadata: {
          ...metadata,
          webhookSource: "generic",
        },
      });

      return c.json(
        {
          ok: true,
          feedbackId: result.item.id,
          category: result.classification.category,
          confidence: result.classification.confidence,
        },
        201,
      );
    } catch (err) {
      deps.log.error("Failed to process generic webhook", err);
      return c.json({ error: "processing_failed" }, 500);
    }
  });

  return app;
}
