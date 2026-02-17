import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { InferContractRouterOutputs } from "@orpc/contract";
import { cliAPIContract } from "@fennec/cli-api-contract";
import { loadConfig } from "./config.js";

// ─── Typed ORPC Client ──────────────────────────────────────────────────

let _orpcClient: ReturnType<typeof createORPCClient> | null = null;

export function getORPCClient() {
  if (_orpcClient) return _orpcClient;

  const config = loadConfig();
  if (!config.token) {
    throw new Error("Not authenticated. Run `fennec auth login` to sign in.");
  }

  const link = new RPCLink({
    url: `${config.apiEndpoint}/cli`,
    headers: async () => ({
      Authorization: `Bearer ${config.token}`,
    }),
  });

  _orpcClient = createORPCClient(link);
  return _orpcClient;
}

export type Outputs = InferContractRouterOutputs<typeof cliAPIContract>;

// ─── Raw HTTP Client (fallback for non-ORPC routes) ─────────────────────

interface RequestOptions {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
}

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;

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

  private async request<T>(
    path: string,
    opts: RequestOptions = {},
  ): Promise<T> {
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
          throw new Error("Authentication expired. Run `fennec auth login`.");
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
        // API wraps responses in { data: ... } — unwrap automatically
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
