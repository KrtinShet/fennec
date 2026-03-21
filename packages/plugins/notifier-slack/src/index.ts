import type {
  PluginManifest,
  PluginModule,
  NotifierPlugin,
  Notification,
} from "@fennec/core";
import { SlackClient } from "./client.js";
import { formatNotification } from "./formatter.js";

export interface SlackPluginConfig {
  /** Slack Incoming Webhook URL (required) */
  webhookUrl: string;
  /** Slack Bot Token for richer API access (optional) */
  botToken?: string;
  /** Default channel for bot API messages (optional, e.g. "#fennec-alerts") */
  channel?: string;
}

export const manifest: PluginManifest = {
  name: "notifier-slack",
  slot: "notifier",
  version: "0.1.0",
};

export function create(config: unknown): NotifierPlugin {
  const opts = config as SlackPluginConfig;
  if (!opts.webhookUrl) {
    throw new Error("notifier-slack: webhookUrl is required");
  }

  const client = new SlackClient(opts.webhookUrl, opts.botToken);
  const channel = opts.channel;

  return {
    async notify(notification: Notification): Promise<void> {
      const message = formatNotification(notification);

      // If a bot token and channel are configured, use the Bot API
      // for richer features (threading, reactions, etc.).
      // Otherwise fall back to the webhook.
      if (opts.botToken && channel) {
        await client.postMessage(channel, message);
      } else {
        await client.sendWebhook(message);
      }
    },
  };
}

const plugin: PluginModule<NotifierPlugin> = { manifest, create };
export default plugin;

// Re-export for consumers
export { SlackClient } from "./client.js";
export {
  formatNotification,
  formatTaskCompleted,
  formatAgentNeedsInput,
  formatDecompositionReady,
  formatBuildFailure,
  formatBudgetAlert,
} from "./formatter.js";
