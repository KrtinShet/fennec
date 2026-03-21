/**
 * SlackBot — Slack integration for feedback ingestion and notifications.
 *
 * Listens for Slack events (messages, app mentions) via webhook,
 * processes them through the feedback pipeline, and supports
 * slash commands (/fennec-status, /fennec-task).
 *
 * Uses native `fetch` for Slack API calls — no external SDK dependency.
 */

import crypto from "node:crypto";
import type { RawFeedback, ProcessedFeedback } from "../services/feedback-pipeline.js";

// ── Config & Deps ────────────────────────────────────────

export interface SlackBotConfig {
  signingSecret?: string;
  botToken?: string;
  feedbackChannels?: string[];
  projectMapping?: Record<string, string>; // channel -> projectId
}

export interface SlackBotDeps {
  feedbackPipeline: {
    ingest(feedback: RawFeedback): Promise<ProcessedFeedback>;
    ingestAndCreateTask(
      feedback: RawFeedback,
    ): Promise<{ processed: ProcessedFeedback; taskId: string | null }>;
  };
  eventBus: { emit(event: string, data: unknown): void };
  log: {
    info(msg: string, ...args: unknown[]): void;
    error(msg: string, ...args: unknown[]): void;
    warn(msg: string, ...args: unknown[]): void;
  };
}

// ── Slack payload types ──────────────────────────────────

export interface SlackEvent {
  type: string;
  challenge?: string;
  token?: string;
  event?: {
    type: string;
    text?: string;
    user?: string;
    channel?: string;
    ts?: string;
    thread_ts?: string;
    bot_id?: string;
  };
  team_id?: string;
}

export interface SlackSlashCommand {
  command: string;
  text: string;
  response_url: string;
  user_id: string;
  user_name: string;
  channel_id: string;
  channel_name: string;
  team_id: string;
  trigger_id: string;
}

export interface SlackResponse {
  statusCode: number;
  body: unknown;
}

// ── Factory ──────────────────────────────────────────────

export function createSlackBot(config: SlackBotConfig, deps: SlackBotDeps) {
  const { feedbackPipeline, eventBus, log } = deps;

  const SLACK_API = "https://slack.com/api";

  /**
   * Verify Slack request signature (v0 signing).
   */
  function verifySignature(
    timestamp: string,
    body: string,
    signature: string,
  ): boolean {
    if (!config.signingSecret) {
      log.warn("No signing secret configured — skipping verification");
      return true;
    }

    // Reject requests older than 5 minutes to prevent replay attacks
    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - Number(timestamp)) > 300) {
      return false;
    }

    const sigBaseString = `v0:${timestamp}:${body}`;
    const hmac = crypto
      .createHmac("sha256", config.signingSecret)
      .update(sigBaseString)
      .digest("hex");
    const expected = `v0=${hmac}`;

    const expectedBuf = Buffer.from(expected);
    const signatureBuf = Buffer.from(signature);

    // Buffers must have the same length for timingSafeEqual
    if (expectedBuf.length !== signatureBuf.length) {
      return false;
    }

    return crypto.timingSafeEqual(expectedBuf, signatureBuf);
  }

  /**
   * Handle incoming Slack event callback.
   */
  async function handleEvent(event: SlackEvent): Promise<SlackResponse> {
    // URL verification challenge
    if (event.type === "url_verification") {
      return { statusCode: 200, body: { challenge: event.challenge } };
    }

    if (event.type !== "event_callback" || !event.event) {
      return { statusCode: 200, body: { ok: true } };
    }

    const inner = event.event;

    // Ignore bot messages to prevent loops
    if (inner.bot_id) {
      return { statusCode: 200, body: { ok: true } };
    }

    // Only process messages from configured feedback channels
    if (
      config.feedbackChannels &&
      config.feedbackChannels.length > 0 &&
      inner.channel &&
      !config.feedbackChannels.includes(inner.channel)
    ) {
      return { statusCode: 200, body: { ok: true } };
    }

    if (inner.type === "message" || inner.type === "app_mention") {
      return await processMessage(inner);
    }

    return { statusCode: 200, body: { ok: true } };
  }

  /**
   * Process a Slack message or app_mention through the feedback pipeline.
   */
  async function processMessage(
    event: NonNullable<SlackEvent["event"]>,
  ): Promise<SlackResponse> {
    const text = event.text ?? "";
    const channel = event.channel ?? "";
    const projectId =
      config.projectMapping?.[channel] ?? "default";

    try {
      const result = await feedbackPipeline.ingest({
        projectId,
        source: "slack",
        content: text,
        metadata: {
          slackUser: event.user,
          slackChannel: channel,
          slackTs: event.ts,
          slackThreadTs: event.thread_ts,
        },
      });

      eventBus.emit("slack.message.processed", {
        channel,
        user: event.user,
        category: result.classification.category,
        feedbackId: result.item.id,
      });

      // Acknowledge in-thread
      const threadTs = event.thread_ts ?? event.ts;
      const ack = `Feedback received and classified as *${result.classification.category}* (confidence: ${(result.classification.confidence * 100).toFixed(0)}%).`;
      await sendMessage(channel, ack, threadTs);

      return { statusCode: 200, body: { ok: true } };
    } catch (err) {
      log.error("Failed to process Slack message", err);
      return {
        statusCode: 200,
        body: { ok: true, error: "processing_failed" },
      };
    }
  }

  /**
   * Handle slash commands (/fennec-status, /fennec-task).
   */
  async function handleSlashCommand(
    command: SlackSlashCommand,
  ): Promise<SlackResponse> {
    switch (command.command) {
      case "/fennec-status": {
        const projectId =
          config.projectMapping?.[command.channel_id] ?? "default";
        return {
          statusCode: 200,
          body: {
            response_type: "ephemeral",
            text: `Fennec is running. Monitoring project \`${projectId}\` in this channel.`,
          },
        };
      }

      case "/fennec-task": {
        if (!command.text.trim()) {
          return {
            statusCode: 200,
            body: {
              response_type: "ephemeral",
              text: "Usage: `/fennec-task <description>` — creates a task from your description.",
            },
          };
        }

        const projectId =
          config.projectMapping?.[command.channel_id] ?? "default";

        try {
          const result = await feedbackPipeline.ingestAndCreateTask({
            projectId,
            source: "slack",
            content: command.text,
            title: command.text.length > 80 ? command.text.slice(0, 77) + "..." : command.text,
            metadata: {
              slackUser: command.user_id,
              slackUserName: command.user_name,
              slackChannel: command.channel_id,
              viaSlashCommand: true,
            },
          });

          const taskInfo = result.taskId
            ? ` Task \`${result.taskId}\` created.`
            : " No task auto-created (below confidence threshold).";

          return {
            statusCode: 200,
            body: {
              response_type: "in_channel",
              text: `Feedback ingested as *${result.processed.classification.category}*${taskInfo}`,
            },
          };
        } catch (err) {
          log.error("Failed to process /fennec-task", err);
          return {
            statusCode: 200,
            body: {
              response_type: "ephemeral",
              text: "Failed to process your request. Please try again.",
            },
          };
        }
      }

      default:
        return {
          statusCode: 200,
          body: {
            response_type: "ephemeral",
            text: `Unknown command: ${command.command}`,
          },
        };
    }
  }

  /**
   * Send a message to a Slack channel via the Bot API.
   */
  async function sendMessage(
    channel: string,
    text: string,
    threadTs?: string,
  ): Promise<void> {
    if (!config.botToken) {
      log.warn("No bot token configured — cannot send Slack message");
      return;
    }

    try {
      const payload: Record<string, string> = { channel, text };
      if (threadTs) {
        payload["thread_ts"] = threadTs;
      }

      const res = await fetch(`${SLACK_API}/chat.postMessage`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          Authorization: `Bearer ${config.botToken}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.status === 429) {
        const retryAfter = res.headers.get("Retry-After") ?? "1";
        log.warn(`Slack rate limited, retry after ${retryAfter}s`);
        return;
      }

      if (!res.ok) {
        log.error(`Slack API error: ${res.status} ${res.statusText}`);
      }
    } catch (err) {
      log.error("Failed to send Slack message", err);
    }
  }

  return { handleEvent, handleSlashCommand, sendMessage, verifySignature };
}
