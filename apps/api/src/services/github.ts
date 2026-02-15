import { timingSafeEqual, createHmac } from "node:crypto";

// Lazy imports for ESM-only packages
let _AppModule: typeof import("@octokit/app") | null = null;
let _OctokitModule: typeof import("@octokit/rest") | null = null;

async function getAppModule() {
  if (!_AppModule) _AppModule = await import("@octokit/app");
  return _AppModule;
}

async function getOctokitModule() {
  if (!_OctokitModule) _OctokitModule = await import("@octokit/rest");
  return _OctokitModule;
}

// ─── Types ──────────────────────────────────────────────────────────────────

export interface GitHubInstallationToken {
  token: string;
  expiresAt: string;
  installationId: number;
}

// ─── Configuration ──────────────────────────────────────────────────────────

interface GitHubAppConfig {
  appId: string;
  privateKey: string;
  webhookSecret: string;
}

function loadConfig(): GitHubAppConfig {
  const appId = process.env.GITHUB_APP_ID;
  const privateKey = process.env.GITHUB_APP_PRIVATE_KEY;
  const webhookSecret = process.env.GITHUB_APP_WEBHOOK_SECRET;

  if (!appId) throw new Error("GITHUB_APP_ID is required");
  if (!privateKey) throw new Error("GITHUB_APP_PRIVATE_KEY is required");
  if (!webhookSecret) throw new Error("GITHUB_APP_WEBHOOK_SECRET is required");

  return {
    appId,
    privateKey: privateKey.includes("BEGIN")
      ? privateKey
      : Buffer.from(privateKey, "base64").toString("utf-8"),
    webhookSecret,
  };
}

// ─── App Singleton ──────────────────────────────────────────────────────────

let _app: InstanceType<(typeof import("@octokit/app"))["App"]> | null = null;

async function getApp() {
  if (_app) return _app;
  const { App } = await getAppModule();
  const config = loadConfig();
  _app = new App({
    appId: config.appId,
    privateKey: config.privateKey,
    webhooks: { secret: config.webhookSecret },
  });
  return _app;
}

// ─── Installation Token Cache ───────────────────────────────────────────────

interface CachedToken {
  token: string;
  expiresAt: number;
  installationId: number;
}

const TOKEN_TTL_MS = 55 * 60 * 1000; // 55 minutes (tokens last 60)
const tokenCache = new Map<number, CachedToken>();

function getCachedToken(installationId: number): CachedToken | null {
  const cached = tokenCache.get(installationId);
  if (!cached) {
    console.log(`[github] cache miss for installation ${installationId}`);
    return null;
  }
  if (Date.now() >= cached.expiresAt) {
    console.log(`[github] cache expired for installation ${installationId}`);
    tokenCache.delete(installationId);
    return null;
  }
  console.log(`[github] cache hit for installation ${installationId}`);
  return cached;
}

function setCachedToken(
  installationId: number,
  token: string,
  expiresAt: Date,
): void {
  tokenCache.set(installationId, {
    token,
    expiresAt: expiresAt.getTime(),
    installationId,
  });
}

export function invalidateTokenCache(installationId: number): void {
  tokenCache.delete(installationId);
  console.log(`[github] cache invalidated for installation ${installationId}`);
}

export function clearTokenCache(): void {
  tokenCache.clear();
}

// ─── Public API ─────────────────────────────────────────────────────────────

export async function getInstallationToken(
  installationId: number,
): Promise<GitHubInstallationToken> {
  const cached = getCachedToken(installationId);
  if (cached) {
    return {
      token: cached.token,
      expiresAt: new Date(cached.expiresAt).toISOString(),
      installationId: cached.installationId,
    };
  }

  try {
    const app = await getApp();
    const octokit = await app.getInstallationOctokit(installationId);
    const { data } = await octokit.request(
      "POST /app/installations/{installation_id}/access_tokens",
      { installation_id: installationId },
    );

    const expiresAt = new Date(data.expires_at);
    const cacheTtl = new Date(Date.now() + TOKEN_TTL_MS);
    const effectiveExpiry = cacheTtl < expiresAt ? cacheTtl : expiresAt;
    setCachedToken(installationId, data.token, effectiveExpiry);

    return {
      token: data.token,
      expiresAt: data.expires_at,
      installationId,
    };
  } catch (error) {
    invalidateTokenCache(installationId);
    throw new Error(
      `Failed to get installation token for ${installationId}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function getInstallationOctokit(
  installationId: number,
): Promise<any> {
  const { Octokit } = await getOctokitModule();
  const { token } = await getInstallationToken(installationId);
  return new Octokit({ auth: token });
}

// ─── Webhook Signature Verification ─────────────────────────────────────────

export function verifyWebhookSignature(
  payload: string,
  signature: string,
  secret: string,
): boolean {
  if (!signature.startsWith("sha256=")) return false;

  const expected = Buffer.from(
    `sha256=${createHmac("sha256", secret).update(payload).digest("hex")}`,
  );
  const actual = Buffer.from(signature);

  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}
