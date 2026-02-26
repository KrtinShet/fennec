// HTTP client for daemon API communication
import { homedir } from "node:os";
import { join } from "node:path";
import { readFileSync, existsSync } from "node:fs";

const DEFAULT_PORT = 4567;
const DEFAULT_HOST = "127.0.0.1";

function getBaseUrl(): string {
  const port = process.env["FENNEC_PORT"] ?? String(DEFAULT_PORT);
  const host = process.env["FENNEC_HOST"] ?? DEFAULT_HOST;
  return `http://${host}:${port}`;
}

export function getDataDir(): string {
  return process.env["FENNEC_DATA_DIR"] ?? join(homedir(), ".fennec");
}

export function getPidPath(): string {
  return join(getDataDir(), "daemon.pid");
}

export function readPid(): number | null {
  const pidPath = getPidPath();
  if (!existsSync(pidPath)) return null;
  const raw = readFileSync(pidPath, "utf-8").trim();
  const pid = parseInt(raw, 10);
  return Number.isNaN(pid) ? null : pid;
}

export function isProcessRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export interface ApiResponse<T = unknown> {
  ok: boolean;
  status: number;
  data: T;
}

async function request<T = unknown>(
  method: string,
  path: string,
  body?: unknown,
): Promise<ApiResponse<T>> {
  const url = `${getBaseUrl()}${path}`;
  const init: RequestInit = {
    method,
    headers: { "Content-Type": "application/json" },
  };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
  }

  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : String(err);
    throw new Error(
      `Cannot connect to daemon at ${getBaseUrl()} — ${msg}`,
    );
  }

  const data = (await res.json()) as T;
  return { ok: res.ok, status: res.status, data };
}

export const api = {
  get: <T = unknown>(path: string) => request<T>("GET", path),
  post: <T = unknown>(path: string, body?: unknown) =>
    request<T>("POST", path, body),
  patch: <T = unknown>(path: string, body?: unknown) =>
    request<T>("PATCH", path, body),
  del: <T = unknown>(path: string) => request<T>("DELETE", path),
};
