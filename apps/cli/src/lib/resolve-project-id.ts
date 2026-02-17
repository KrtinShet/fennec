import { loadConfig } from "./config.js";

export function resolveProjectId(explicit?: string): string {
  if (explicit) return explicit;
  const config = loadConfig();
  if (config.defaultProjectId) return config.defaultProjectId;
  console.error(
    "No project specified. Use --project <id> or set a default with `fennec workspace switch`.",
  );
  process.exit(1);
}
