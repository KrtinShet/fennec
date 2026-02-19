import fs from "node:fs";
import path from "node:path";
import os from "node:os";

export interface FennecConfig {
  apiEndpoint: string;
  token?: string;
  tokenId?: string;
  expiresAt?: string;
  userId?: string;
  defaultWorkspaceId?: string;
  defaultProjectId?: string;
}

const CONFIG_DIR = path.join(os.homedir(), ".fennec");
const CONFIG_FILE = path.join(CONFIG_DIR, "config.json");

const DEFAULT_CONFIG: FennecConfig = {
  apiEndpoint: "http://localhost:8889/api",
};

export function loadConfig(): FennecConfig {
  try {
    const raw = fs.readFileSync(CONFIG_FILE, "utf-8");
    return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveConfig(config: Partial<FennecConfig>): void {
  const existing = loadConfig();
  const merged = { ...existing, ...config };

  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  }

  fs.writeFileSync(CONFIG_FILE, JSON.stringify(merged, null, 2), {
    mode: 0o600,
  });
}

export function clearConfig(): void {
  if (fs.existsSync(CONFIG_FILE)) {
    fs.unlinkSync(CONFIG_FILE);
  }
}
