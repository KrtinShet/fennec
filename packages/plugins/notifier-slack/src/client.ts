import type { SlackMessage, SlackApiResponse } from "./types.js";

export class SlackClient {
  constructor(
    private readonly webhookUrl: string,
    private readonly botToken?: string,
  ) {}

  /**
   * Send a message via Slack Incoming Webhook.
   * This is the simplest integration — no OAuth, no scopes needed.
   */
  async sendWebhook(message: SlackMessage): Promise<void> {
    const response = await fetch(this.webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message),
    });

    if (!response.ok) {
      throw new Error(`Slack webhook error: ${String(response.status)}`);
    }
  }

  /**
   * Send a message via Slack Bot API (chat.postMessage).
   * Requires a bot token with chat:write scope.
   */
  async postMessage(channel: string, message: SlackMessage): Promise<void> {
    if (!this.botToken) {
      throw new Error("Bot token required for postMessage");
    }

    const response = await fetch("https://slack.com/api/chat.postMessage", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.botToken}`,
      },
      body: JSON.stringify({ channel, ...message }),
    });

    if (!response.ok) {
      throw new Error(`Slack API error: ${String(response.status)}`);
    }

    const data = (await response.json()) as SlackApiResponse;
    if (!data.ok) {
      throw new Error(`Slack API error: ${data.error ?? "Unknown error"}`);
    }
  }
}
