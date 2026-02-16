import type { IIntegration, NotificationPayload } from "./base";

interface SlackConfig {
  webhookUrl: string;
  defaultChannel?: string;
  botName?: string;
}

const EVENT_ICONS: Record<string, string> = {
  thread_activity: ":speech_balloon:",
  task_completed: ":white_check_mark:",
  task_failed: ":x:",
  sprint_completed: ":trophy:",
  approval_requested: ":hand:",
};

export class SlackIntegration implements IIntegration {
  private config: SlackConfig | null = null;

  async configure(config: Record<string, unknown>): Promise<void> {
    const webhookUrl = config.webhookUrl as string | undefined;
    if (!webhookUrl || !webhookUrl.startsWith("https://hooks.slack.com/")) {
      throw new Error("Invalid Slack webhook URL");
    }
    this.config = {
      webhookUrl,
      defaultChannel: (config.defaultChannel as string) ?? undefined,
      botName: (config.botName as string) ?? "Fennec",
    };
  }

  async sendNotification(
    payload: NotificationPayload,
  ): Promise<{ success: boolean }> {
    if (!this.config) {
      throw new Error("Slack integration not configured");
    }

    const icon = EVENT_ICONS[payload.event] ?? ":bell:";

    const blocks = [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `${icon} *${payload.title}*\n${payload.message}`,
        },
      },
    ];

    if (payload.url) {
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `<${payload.url}|View in Fennec>`,
        },
      });
    }

    const body = JSON.stringify({
      username: this.config.botName ?? "Fennec",
      channel: this.config.defaultChannel,
      blocks,
    });

    const response = await fetch(this.config.webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });

    if (!response.ok) {
      throw new Error(`Slack webhook failed: ${response.status}`);
    }

    return { success: true };
  }

  async handleWebhook(
    payload: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    // Handle Slack URL verification challenge
    if (payload.type === "url_verification") {
      return { challenge: payload.challenge };
    }

    // Handle slash commands
    if (payload.command) {
      const command = payload.command as string;
      const text = (payload.text as string) ?? "";

      switch (command) {
        case "/fennec":
          return handleFennecCommand(text);
        default:
          return {
            response_type: "ephemeral",
            text: `Unknown command: ${command}`,
          };
      }
    }

    return { ok: true };
  }

  async getStatus(): Promise<{ connected: boolean; error?: string }> {
    if (!this.config) {
      return { connected: false, error: "Not configured" };
    }

    try {
      // Validate webhook URL is reachable by checking format
      const url = new URL(this.config.webhookUrl);
      if (url.hostname !== "hooks.slack.com") {
        return { connected: false, error: "Invalid webhook host" };
      }
      return { connected: true };
    } catch {
      return { connected: false, error: "Invalid webhook URL" };
    }
  }
}

function handleFennecCommand(text: string): Record<string, unknown> {
  const parts = text.trim().split(/\s+/);
  const subcommand = parts[0] ?? "help";

  switch (subcommand) {
    case "status":
      return {
        response_type: "in_channel",
        text: ":fox_face: Fennec is running. Use `/fennec help` for available commands.",
      };
    case "help":
      return {
        response_type: "ephemeral",
        text: [
          "*Fennec Slash Commands*",
          "`/fennec status` — Check Fennec status",
          "`/fennec help` — Show this help",
        ].join("\n"),
      };
    default:
      return {
        response_type: "ephemeral",
        text: `Unknown subcommand: ${subcommand}. Try \`/fennec help\``,
      };
  }
}
