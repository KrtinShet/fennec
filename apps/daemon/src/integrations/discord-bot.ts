/**
 * DiscordBot — Discord integration for feedback ingestion and notifications.
 *
 * Webhook-based (no persistent WebSocket connection) to keep the daemon lightweight.
 * Processes messages from configured channels, posts notifications for agent events,
 * and supports slash command interactions.
 */

import type { RawFeedback, ProcessedFeedback } from "../services/feedback-pipeline.js";

// ── Config & Deps ────────────────────────────────────────

export interface DiscordBotConfig {
  webhookUrl?: string; // for sending messages
  botToken?: string; // for slash commands
  applicationId?: string;
  guildId?: string;
  feedbackChannels?: string[];
  notificationChannels?: string[];
  projectMapping?: Record<string, string>; // channel -> projectId
}

export interface DiscordBotDeps {
  feedbackPipeline: {
    ingest(feedback: RawFeedback): Promise<ProcessedFeedback>;
  };
  chatOrchestrator?: {
    orchestrate(request: {
      message: string;
      projectId?: string;
    }): Promise<{ message: string }>;
  };
  eventBus: {
    emit(event: string, data: unknown): void;
    on(event: string, handler: (data: unknown) => void): void;
  };
  log: {
    info(msg: string, ...args: unknown[]): void;
    error(msg: string, ...args: unknown[]): void;
  };
}

// ── Discord payload types ────────────────────────────────

export interface DiscordInteraction {
  type: number; // 1=PING, 2=APPLICATION_COMMAND, 3=MESSAGE_COMPONENT
  id: string;
  token: string;
  data?: {
    name?: string;
    custom_id?: string;
    options?: Array<{ name: string; value: string }>;
  };
  member?: {
    user: { id: string; username: string };
  };
  channel_id?: string;
  guild_id?: string;
  message?: {
    id: string;
    embeds?: DiscordEmbed[];
  };
}

export interface DiscordResponse {
  type: number; // 1=PONG, 4=CHANNEL_MESSAGE, 6=DEFERRED_UPDATE, 7=UPDATE_MESSAGE
  data?: {
    content?: string;
    embeds?: DiscordEmbed[];
    components?: DiscordComponent[];
    flags?: number;
  };
}

export interface DiscordEmbed {
  title?: string;
  description?: string;
  color?: number;
  fields?: Array<{ name: string; value: string; inline?: boolean }>;
  footer?: { text: string };
  timestamp?: string;
}

export interface DiscordComponent {
  type: number; // 1=ACTION_ROW, 2=BUTTON
  components?: Array<{
    type: number;
    style: number; // 1=PRIMARY, 2=SECONDARY, 3=SUCCESS, 4=DANGER
    label: string;
    custom_id: string;
  }>;
}

// ── Constants ────────────────────────────────────────────

const INTERACTION_TYPE = {
  PING: 1,
  APPLICATION_COMMAND: 2,
  MESSAGE_COMPONENT: 3,
} as const;

const RESPONSE_TYPE = {
  PONG: 1,
  CHANNEL_MESSAGE: 4,
  DEFERRED_UPDATE: 6,
  UPDATE_MESSAGE: 7,
} as const;

const COLORS = {
  info: 0x3498db, // blue
  warning: 0xf39c12, // orange
  error: 0xe74c3c, // red
  success: 0x2ecc71, // green
} as const;

// ── Factory ──────────────────────────────────────────────

export function createDiscordBot(
  config: DiscordBotConfig,
  deps: DiscordBotDeps,
) {
  const { feedbackPipeline, eventBus, log } = deps;

  /**
   * Handle incoming Discord interaction (webhook).
   */
  async function handleInteraction(
    interaction: DiscordInteraction,
  ): Promise<DiscordResponse> {
    // Respond to PING with PONG (required for Discord verification)
    if (interaction.type === INTERACTION_TYPE.PING) {
      return { type: RESPONSE_TYPE.PONG };
    }

    // Slash commands
    if (interaction.type === INTERACTION_TYPE.APPLICATION_COMMAND) {
      return await handleCommand(interaction);
    }

    // Button/component interactions
    if (interaction.type === INTERACTION_TYPE.MESSAGE_COMPONENT) {
      return await handleComponent(interaction);
    }

    return {
      type: RESPONSE_TYPE.CHANNEL_MESSAGE,
      data: { content: "Unknown interaction type.", flags: 64 },
    };
  }

  /**
   * Handle slash commands (/status, /tasks, /approve).
   */
  async function handleCommand(
    interaction: DiscordInteraction,
  ): Promise<DiscordResponse> {
    const name = interaction.data?.name;
    const channelId = interaction.channel_id ?? "";
    const projectId =
      config.projectMapping?.[channelId] ?? "default";

    switch (name) {
      case "status":
        return {
          type: RESPONSE_TYPE.CHANNEL_MESSAGE,
          data: {
            embeds: [
              {
                title: "Fennec Status",
                description: `Monitoring project \`${projectId}\` in this channel.`,
                color: COLORS.info,
                footer: { text: "Fennec AutoDev" },
              },
            ],
            flags: 64, // ephemeral
          },
        };

      case "tasks": {
        const filterText =
          interaction.data?.options?.find((o) => o.name === "filter")?.value ??
          "all";
        return {
          type: RESPONSE_TYPE.CHANNEL_MESSAGE,
          data: {
            embeds: [
              {
                title: "Task Overview",
                description: `Showing tasks for project \`${projectId}\` (filter: ${filterText}).`,
                color: COLORS.info,
                footer: { text: "Use /fennec-task to create a new task" },
              },
            ],
            flags: 64,
          },
        };
      }

      case "approve": {
        const approvalId =
          interaction.data?.options?.find((o) => o.name === "id")?.value;
        if (!approvalId) {
          return {
            type: RESPONSE_TYPE.CHANNEL_MESSAGE,
            data: {
              content: "Please provide an approval ID: `/approve id:<id>`",
              flags: 64,
            },
          };
        }

        eventBus.emit("approval.approved", {
          approvalId,
          approvedBy: interaction.member?.user.username ?? "unknown",
          source: "discord",
        });

        return {
          type: RESPONSE_TYPE.CHANNEL_MESSAGE,
          data: {
            content: `Approval \`${approvalId}\` has been approved.`,
            flags: 0,
          },
        };
      }

      case "feedback": {
        const text =
          interaction.data?.options?.find((o) => o.name === "text")?.value;
        if (!text) {
          return {
            type: RESPONSE_TYPE.CHANNEL_MESSAGE,
            data: {
              content:
                "Please provide feedback text: `/feedback text:<your feedback>`",
              flags: 64,
            },
          };
        }

        try {
          const result = await feedbackPipeline.ingest({
            projectId,
            source: "api",
            content: text,
            metadata: {
              discordUser: interaction.member?.user.username,
              discordChannel: channelId,
              discordGuild: interaction.guild_id,
            },
          });

          return {
            type: RESPONSE_TYPE.CHANNEL_MESSAGE,
            data: {
              embeds: [
                {
                  title: "Feedback Received",
                  description: text,
                  color: COLORS.success,
                  fields: [
                    {
                      name: "Category",
                      value: result.classification.category,
                      inline: true,
                    },
                    {
                      name: "Priority",
                      value: result.classification.suggestedPriority,
                      inline: true,
                    },
                    {
                      name: "Confidence",
                      value: `${(result.classification.confidence * 100).toFixed(0)}%`,
                      inline: true,
                    },
                  ],
                },
              ],
            },
          };
        } catch (err) {
          log.error("Failed to process Discord feedback", err);
          return {
            type: RESPONSE_TYPE.CHANNEL_MESSAGE,
            data: {
              content: "Failed to process feedback. Please try again.",
              flags: 64,
            },
          };
        }
      }

      default:
        return {
          type: RESPONSE_TYPE.CHANNEL_MESSAGE,
          data: { content: `Unknown command: ${name ?? "unknown"}`, flags: 64 },
        };
    }
  }

  /**
   * Handle button/component interactions (approve/reject).
   */
  async function handleComponent(
    interaction: DiscordInteraction,
  ): Promise<DiscordResponse> {
    const customId = interaction.data?.custom_id ?? "";

    if (customId.startsWith("approve_")) {
      const approvalId = customId.replace("approve_", "");
      eventBus.emit("approval.approved", {
        approvalId,
        approvedBy: interaction.member?.user.username ?? "unknown",
        source: "discord",
      });

      return {
        type: RESPONSE_TYPE.UPDATE_MESSAGE,
        data: {
          content: `Approved by ${interaction.member?.user.username ?? "unknown"}.`,
          components: [],
        },
      };
    }

    if (customId.startsWith("reject_")) {
      const approvalId = customId.replace("reject_", "");
      eventBus.emit("approval.rejected", {
        approvalId,
        rejectedBy: interaction.member?.user.username ?? "unknown",
        source: "discord",
      });

      return {
        type: RESPONSE_TYPE.UPDATE_MESSAGE,
        data: {
          content: `Rejected by ${interaction.member?.user.username ?? "unknown"}.`,
          components: [],
        },
      };
    }

    return {
      type: RESPONSE_TYPE.CHANNEL_MESSAGE,
      data: { content: "Unknown action.", flags: 64 },
    };
  }

  /**
   * Send a message via Discord webhook.
   */
  async function sendMessage(
    content: string,
    options?: { embed?: DiscordEmbed },
  ): Promise<void> {
    if (!config.webhookUrl) {
      log.error("No Discord webhook URL configured");
      return;
    }

    try {
      const payload: Record<string, unknown> = { content };
      if (options?.embed) {
        payload["embeds"] = [options.embed];
      }

      const res = await fetch(config.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.status === 429) {
        const retryAfter = res.headers.get("Retry-After") ?? "1";
        log.error(`Discord rate limited, retry after ${retryAfter}s`);
        return;
      }

      if (!res.ok) {
        log.error(`Discord webhook error: ${res.status} ${res.statusText}`);
      }
    } catch (err) {
      log.error("Failed to send Discord message", err);
    }
  }

  /**
   * Send an approval request with approve/reject buttons.
   */
  async function sendApprovalRequest(approval: {
    id: string;
    description: string;
    gateType: string;
    projectName: string;
  }): Promise<void> {
    if (!config.webhookUrl) {
      log.error("No Discord webhook URL configured for approval request");
      return;
    }

    try {
      const payload = {
        embeds: [
          {
            title: `Approval Required: ${approval.gateType}`,
            description: approval.description,
            color: COLORS.warning,
            fields: [
              { name: "Project", value: approval.projectName, inline: true },
              { name: "Gate", value: approval.gateType, inline: true },
              { name: "ID", value: approval.id, inline: true },
            ],
            timestamp: new Date().toISOString(),
          },
        ],
        components: [
          {
            type: 1, // ACTION_ROW
            components: [
              {
                type: 2, // BUTTON
                style: 3, // SUCCESS
                label: "Approve",
                custom_id: `approve_${approval.id}`,
              },
              {
                type: 2,
                style: 4, // DANGER
                label: "Reject",
                custom_id: `reject_${approval.id}`,
              },
            ],
          },
        ],
      };

      const res = await fetch(config.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        log.error(
          `Discord webhook error on approval: ${res.status} ${res.statusText}`,
        );
      }
    } catch (err) {
      log.error("Failed to send Discord approval request", err);
    }
  }

  /**
   * Auto-wire to EventBus for notifications.
   */
  function autoWire(): void {
    eventBus.on("task.completed", (data: unknown) => {
      const d = data as Record<string, string>;
      void sendMessage("", {
        embed: {
          title: "Task Completed",
          description: d["title"] ?? `Task \`${d["taskId"] ?? "unknown"}\` completed.`,
          color: COLORS.success,
          fields: [
            {
              name: "Project",
              value: d["projectId"] ?? "unknown",
              inline: true,
            },
          ],
          timestamp: new Date().toISOString(),
        },
      });
    });

    eventBus.on("task.failed", (data: unknown) => {
      const d = data as Record<string, string>;
      void sendMessage("", {
        embed: {
          title: "Task Failed",
          description: d["error"] ?? `Task \`${d["taskId"] ?? "unknown"}\` failed.`,
          color: COLORS.error,
          fields: [
            {
              name: "Project",
              value: d["projectId"] ?? "unknown",
              inline: true,
            },
          ],
          timestamp: new Date().toISOString(),
        },
      });
    });

    eventBus.on("approval.requested", (data: unknown) => {
      const d = data as {
        id: string;
        description: string;
        gateType: string;
        projectName: string;
      };
      void sendApprovalRequest(d);
    });

    eventBus.on("impact.detected", (data: unknown) => {
      const d = data as Record<string, string>;
      void sendMessage("", {
        embed: {
          title: "Cross-Project Impact Detected",
          description:
            d["description"] ?? "A change may impact other projects.",
          color: COLORS.warning,
          fields: [
            {
              name: "Source",
              value: d["sourceProject"] ?? "unknown",
              inline: true,
            },
            {
              name: "Affected",
              value: d["affectedProject"] ?? "unknown",
              inline: true,
            },
          ],
          timestamp: new Date().toISOString(),
        },
      });
    });

    log.info("Discord bot auto-wired to EventBus");
  }

  return { handleInteraction, sendMessage, sendApprovalRequest, autoWire };
}
