import { loadConfig, saveConfig } from "./config.js";

// ─── HTTP Client ─────────────────────────────────────────────────────────

interface RequestOptions {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
}

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;
const ROTATION_THRESHOLD_MS = 24 * 60 * 60 * 1000; // 24 hours

export class ApiClient {
  private apiEndpoint: string;
  private token: string;

  constructor() {
    const config = loadConfig();
    if (!config.token) {
      throw new Error("Not authenticated. Run `fennec auth login` to sign in.");
    }
    this.apiEndpoint = config.apiEndpoint;
    this.token = config.token;
  }

  private async autoRotateIfNeeded(): Promise<void> {
    const config = loadConfig();
    if (!config.expiresAt || !config.tokenId) return;

    const expiresAt = new Date(config.expiresAt).getTime();
    const now = Date.now();

    if (expiresAt - now > ROTATION_THRESHOLD_MS) return;
    if (expiresAt <= now) return; // Already expired, rotation won't help

    try {
      const result = await this.requestRaw<{
        token: string;
        jwt: string;
        expiresAt: string;
      }>(`/auth/tokens/${config.tokenId}/rotate`, { method: "POST" });

      let tokenId: string | undefined;
      try {
        const payload = JSON.parse(
          Buffer.from(result.jwt.split(".")[1], "base64").toString(),
        );
        tokenId = payload.jti;
      } catch {
        // keep existing tokenId
      }

      saveConfig({
        token: result.jwt,
        tokenId: tokenId ?? config.tokenId,
        expiresAt: result.expiresAt,
      });
      this.token = result.jwt;
    } catch {
      // Rotation failed — continue with current token
    }
  }

  private async requestRaw<T>(
    path: string,
    opts: RequestOptions = {},
  ): Promise<T> {
    const url = `${this.apiEndpoint}${path}`;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.token}`,
      ...opts.headers,
    };

    const res = await fetch(url, {
      method: opts.method ?? "GET",
      headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`API error ${res.status}: ${text}`);
    }

    const json = await res.json();
    if (json && typeof json === "object" && "data" in json) {
      return json.data as T;
    }
    return json as T;
  }

  private async request<T>(
    path: string,
    opts: RequestOptions = {},
  ): Promise<T> {
    // Auto-rotate token if expiring within 24 hours
    await this.autoRotateIfNeeded();

    const url = `${this.apiEndpoint}${path}`;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.token}`,
      ...opts.headers,
    };

    let lastError: Error | undefined;

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        const res = await fetch(url, {
          method: opts.method ?? "GET",
          headers,
          body: opts.body ? JSON.stringify(opts.body) : undefined,
        });

        if (res.status === 401) {
          // Attempt rotation once on 401
          const config = loadConfig();
          if (config.tokenId && attempt === 0) {
            try {
              await this.autoRotateIfNeeded();
              // Update headers with new token
              headers.Authorization = `Bearer ${this.token}`;
              continue;
            } catch {
              // Rotation failed
            }
          }
          console.error(
            "Session expired. Run 'fennec login' to re-authenticate.",
          );
          process.exit(1);
        }

        if (res.status >= 500 && attempt < MAX_RETRIES - 1) {
          lastError = new Error(`Server error: ${res.status}`);
          await sleep(BASE_DELAY_MS * Math.pow(2, attempt));
          continue;
        }

        if (!res.ok) {
          const text = await res.text().catch(() => "");
          throw new Error(`API error ${res.status}: ${text}`);
        }

        const json = await res.json();
        if (json && typeof json === "object" && "data" in json) {
          return json.data as T;
        }
        return json as T;
      } catch (err) {
        if (err instanceof TypeError && attempt < MAX_RETRIES - 1) {
          lastError = err;
          await sleep(BASE_DELAY_MS * Math.pow(2, attempt));
          continue;
        }
        throw err;
      }
    }

    throw lastError ?? new Error("Request failed after retries");
  }

  async get<T>(path: string): Promise<T> {
    return this.request<T>(path);
  }

  async post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, { method: "POST", body });
  }

  async put<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, { method: "PUT", body });
  }

  async delete<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: "DELETE" });
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
