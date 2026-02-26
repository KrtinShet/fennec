import { z } from "zod";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { parse as parseYaml } from "yaml";

const PluginRefSchema = z.string().optional();

const ConfigSchema = z.object({
  port: z.number().int().min(1).max(65535).default(4567),
  dataDir: z.string().default(join(homedir(), ".fennec")),
  logLevel: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),
  apiKey: z.string().optional(),
  databaseUrl: z.string().default(process.env["DATABASE_URL"] ?? ""),
  scheduler: z
    .object({
      intervalMs: z.number().int().min(1000).default(10_000),
    })
    .default({ intervalMs: 10_000 }),
  plugins: z
    .object({
      agent: PluginRefSchema,
      runtime: PluginRefSchema,
      workspace: PluginRefSchema,
      scm: PluginRefSchema,
      notifier: PluginRefSchema,
    })
    .default({}),
});

export type DaemonConfig = z.infer<typeof ConfigSchema>;

export function loadConfig(overrides?: Partial<DaemonConfig>): DaemonConfig {
  const configPath = join(homedir(), ".fennec", "config.yaml");
  let fileData: Record<string, unknown> = {};

  if (existsSync(configPath)) {
    const raw = readFileSync(configPath, "utf-8");
    const parsed: unknown = parseYaml(raw);
    if (parsed && typeof parsed === "object") {
      fileData = parsed as Record<string, unknown>;
    }
  }

  return ConfigSchema.parse({ ...fileData, ...overrides });
}
