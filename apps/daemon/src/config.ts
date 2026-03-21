import { z } from "zod";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { randomBytes } from "node:crypto";
import { parse as parseYaml } from "yaml";

const PluginRefSchema = z.string().optional();

const AuthConfigSchema = z
  .object({
    /** Authentication mode: local (no auth), api-key, or jwt. */
    mode: z.enum(["local", "api-key", "jwt"]).default("local"),
    /** Secret used to verify JWT signatures (required when mode is "jwt"). */
    jwtSecret: z.string().optional(),
    /** Default org ID assigned to API-key authenticated requests. */
    defaultOrg: z.string().optional(),
  })
  .default({ mode: "local" });

const ConfigSchema = z.object({
  port: z.number().int().min(1).max(65535).default(4567),
  dataDir: z.string().default(join(homedir(), ".fennec")),
  logLevel: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),
  apiKey: z.string().optional(),
  databaseUrl: z.string().default(process.env["DATABASE_URL"] ?? ""),
  auth: AuthConfigSchema,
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

  // Slack integration
  slackSigningSecret: z.string().optional(),
  slackBotToken: z.string().optional(),
  slackFeedbackChannels: z.array(z.string()).optional(),
  slackProjectMapping: z.record(z.string(), z.string()).optional(),

  // Discord integration
  discordWebhookUrl: z.string().optional(),
  discordBotToken: z.string().optional(),
  discordGuildId: z.string().optional(),
  discordFeedbackChannels: z.array(z.string()).optional(),
  discordProjectMapping: z.record(z.string(), z.string()).optional(),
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

  const config = ConfigSchema.parse({ ...fileData, ...overrides });

  // Auto-generate jwtSecret at runtime if not explicitly configured.
  if (!config.auth.jwtSecret) {
    config.auth.jwtSecret = randomBytes(32).toString("hex");
  }

  return config;
}
