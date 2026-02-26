import type {
  PluginManifest,
  PluginModule,
  NotifierPlugin,
  Notification,
} from "@fennec/core";
import notifier from "node-notifier";

export const manifest: PluginManifest = {
  name: "desktop",
  slot: "notifier",
  version: "0.1.0",
};

export function create(): NotifierPlugin {
  return {
    async notify(notification: Notification): Promise<void> {
      notifier.notify({
        title: notification.title,
        message: notification.body,
        sound: notification.type === "action" || notification.type === "escalation",
      });
    },
  };
}

const plugin: PluginModule<NotifierPlugin> = { manifest, create };
export default plugin;
