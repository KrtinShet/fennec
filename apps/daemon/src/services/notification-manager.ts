/**
 * NotificationManager — unified notification routing to Slack, Discord, and desktop.
 *
 * Routes notifications to all configured channels and auto-wires to EventBus
 * for common events (task completion, failures, approvals, impacts).
 */

import type { createSlackBot } from "../integrations/slack-bot.js";
import type { createDiscordBot } from "../integrations/discord-bot.js";

// ── Types ────────────────────────────────────────────────

export type NotificationChannel = "slack" | "discord" | "desktop";
export type NotificationLevel = "info" | "warning" | "error" | "success";

export interface Notification {
  title: string;
  message: string;
  level: NotificationLevel;
  projectId?: string;
  channels?: NotificationChannel[];
}

export interface NotificationManagerDeps {
  slackBot?: ReturnType<typeof createSlackBot>;
  discordBot?: ReturnType<typeof createDiscordBot>;
  desktopNotifier?: { send(title: string, message: string): Promise<void> };
  eventBus: { on(event: string, handler: (data: unknown) => void): void };
}

// ── Helpers ──────────────────────────────────────────────

const LEVEL_EMOJI: Record<NotificationLevel, string> = {
  info: "[INFO]",
  warning: "[WARN]",
  error: "[ERROR]",
  success: "[OK]",
};

const DISCORD_COLORS: Record<NotificationLevel, number> = {
  info: 0x3498db,
  warning: 0xf39c12,
  error: 0xe74c3c,
  success: 0x2ecc71,
};

// ── Factory ──────────────────────────────────────────────

export function createNotificationManager(deps: NotificationManagerDeps) {
  const { slackBot, discordBot, desktopNotifier, eventBus } = deps;

  /**
   * Route a notification to all configured (or specified) channels.
   */
  async function notify(notification: Notification): Promise<void> {
    const channels = notification.channels ?? getAvailableChannels();
    const prefix = LEVEL_EMOJI[notification.level];

    const promises: Promise<void>[] = [];

    if (channels.includes("slack") && slackBot) {
      promises.push(
        slackBot.sendMessage(
          "general",
          `${prefix} *${notification.title}*\n${notification.message}`,
        ),
      );
    }

    if (channels.includes("discord") && discordBot) {
      promises.push(
        discordBot.sendMessage("", {
          embed: {
            title: notification.title,
            description: notification.message,
            color: DISCORD_COLORS[notification.level],
            timestamp: new Date().toISOString(),
          },
        }),
      );
    }

    if (channels.includes("desktop") && desktopNotifier) {
      promises.push(
        desktopNotifier.send(
          `${prefix} ${notification.title}`,
          notification.message,
        ),
      );
    }

    await Promise.allSettled(promises);
  }

  /**
   * Return channels that have integrations configured.
   */
  function getAvailableChannels(): NotificationChannel[] {
    const available: NotificationChannel[] = [];
    if (slackBot) available.push("slack");
    if (discordBot) available.push("discord");
    if (desktopNotifier) available.push("desktop");
    return available;
  }

  /**
   * Auto-wire to EventBus to send notifications on common events.
   */
  function autoWire(): void {
    eventBus.on("task.completed", (data: unknown) => {
      const d = data as Record<string, string>;
      void notify({
        title: "Task Completed",
        message:
          d["title"] ?? `Task \`${d["taskId"] ?? "unknown"}\` completed.`,
        level: "success",
        projectId: d["projectId"],
      });
    });

    eventBus.on("task.failed", (data: unknown) => {
      const d = data as Record<string, string>;
      void notify({
        title: "Task Failed",
        message:
          d["error"] ?? `Task \`${d["taskId"] ?? "unknown"}\` failed.`,
        level: "error",
        projectId: d["projectId"],
      });
    });

    eventBus.on("approval.requested", (data: unknown) => {
      const d = data as Record<string, string>;
      void notify({
        title: `Approval Required: ${d["gateType"] ?? "unknown"}`,
        message: d["description"] ?? "An approval is required.",
        level: "warning",
        projectId: d["projectId"],
      });
    });

    eventBus.on("impact.detected", (data: unknown) => {
      const d = data as Record<string, string>;
      void notify({
        title: "Cross-Project Impact",
        message:
          d["description"] ?? "A change may impact other projects.",
        level: "warning",
      });
    });

    eventBus.on("feedback.ingested", (data: unknown) => {
      const d = data as Record<string, string>;
      if (d["category"] === "bug") {
        void notify({
          title: "Bug Report Received",
          message: `A new bug report was filed for project \`${d["projectId"] ?? "unknown"}\`.`,
          level: "warning",
          projectId: d["projectId"],
        });
      }
    });
  }

  return { notify, autoWire };
}
