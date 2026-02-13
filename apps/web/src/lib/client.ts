import { cachedFetch } from "@/lib/cache";

// Requests go through Next.js rewrite → API server, so use relative URLs
const API_URL = "";

/** When true, hooks use the real API backend instead of the in-memory mock store. */
export const USE_REAL_API =
  process.env.NEXT_PUBLIC_USE_REAL_API === "true" ||
  process.env.NEXT_PUBLIC_API_URL !== undefined;

// ---------------------------------------------------------------------------
// Error types
// ---------------------------------------------------------------------------

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly error: string,
    public readonly detail: string,
  ) {
    super(`API error ${status}: ${error}`);
    this.name = "ApiError";
  }

  /** True for 5xx or network errors that may succeed on retry. */
  get isRetryable(): boolean {
    return this.status >= 500 || this.status === 0;
  }
}

export class NetworkError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = "NetworkError";
  }
}

// ---------------------------------------------------------------------------
// Retry helpers
// ---------------------------------------------------------------------------

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function backoffDelay(attempt: number): number {
  const delay = BASE_DELAY_MS * Math.pow(2, attempt);
  const jitter = Math.random() * 500;
  return delay + jitter;
}

function isRetryable(err: unknown): boolean {
  if (err instanceof ApiError) return err.isRetryable;
  if (err instanceof NetworkError) return true;
  return false;
}

// ---------------------------------------------------------------------------
// Core fetch with retry
// ---------------------------------------------------------------------------

async function fetchWithRetry<T>(
  url: string,
  options: RequestInit | undefined,
  retries: number,
): Promise<T> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        credentials: "include",
        headers: { "Content-Type": "application/json", ...options?.headers },
        ...options,
      });

      if (!res.ok) {
        let error = `HTTP ${res.status}`;
        let detail = res.statusText;
        try {
          const body = await res.json();
          error = body.error || error;
          detail = body.detail || detail;
        } catch {
          // Response wasn't JSON
        }
        throw new ApiError(res.status, error, detail);
      }

      return res.json();
    } catch (err) {
      // Wrap raw fetch failures as NetworkError
      if (err instanceof TypeError && !(err instanceof ApiError)) {
        const networkErr = new NetworkError(
          `Network request failed: ${err.message}`,
          err,
        );
        if (attempt < retries) {
          const delay = backoffDelay(attempt);
          console.warn(
            `[apiClient] Network error, retry ${attempt + 1}/${retries} in ${Math.round(delay)}ms`,
          );
          await sleep(delay);
          continue;
        }
        throw networkErr;
      }

      if (isRetryable(err) && attempt < retries) {
        const delay = backoffDelay(attempt);
        console.warn(
          `[apiClient] Retryable error, retry ${attempt + 1}/${retries} in ${Math.round(delay)}ms`,
        );
        await sleep(delay);
        continue;
      }

      throw err;
    }
  }

  throw new NetworkError(`Failed after ${retries} retries`);
}

// ---------------------------------------------------------------------------
// Public client
// ---------------------------------------------------------------------------

export async function apiClient<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const isGet = !options?.method || options.method === "GET";
  const url = `${API_URL}${path}`;

  const doFetch = async (): Promise<T> => {
    return fetchWithRetry<T>(url, options, MAX_RETRIES);
  };

  // Cache and deduplicate GET requests (10s TTL)
  if (isGet) {
    return cachedFetch<T>(path, doFetch, 10_000);
  }

  return doFetch();
}
