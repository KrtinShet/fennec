import { Hono } from "hono";
import type { PluginLoader } from "@fennec/core";

interface PluginInfo {
  name: string;
  version: string;
  isDefault: boolean;
}

export function pluginRoutes(pluginLoader: PluginLoader): Hono {
  const app = new Hono();

  app.get("/api/plugins", (c) => {
    const manifests = pluginLoader.listPlugins();
    const result: Record<string, PluginInfo[]> = {};

    for (const m of manifests) {
      if (!result[m.slot]) result[m.slot] = [];

      // Check if this plugin is the default for its slot
      const defaultInstance = pluginLoader.getOptional(m.slot);
      const thisInstance = pluginLoader.getByNameOptional(m.slot, m.name);
      const isDefault = defaultInstance !== undefined && defaultInstance === thisInstance;

      result[m.slot]!.push({
        name: m.name,
        version: m.version,
        isDefault,
      });
    }

    return c.json(result);
  });

  return app;
}
