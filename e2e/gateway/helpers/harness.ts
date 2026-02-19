/**
 * Integration test harness for the gateway.
 *
 * Provides helpers to:
 * - Start the gateway Hono app and test it via app.request() (no HTTP server needed)
 * - Start a mock callback HTTP server that captures delivered events
 * - Build and point PATH at the mock Claude CLI binary
 * - Tear everything down cleanly
 */

import http from "node:http";
import { createApp } from "../../../apps/gateway/src/app";
import { resetProcessManager } from "../../../apps/gateway/src/lib/process-manager";
import type { ExecutionRequest } from "@fennec/types";
import fs from "node:fs";
import path from "node:path";

// ─── Types ──────────────────────────────────────────────────────────────

export interface CapturedEvent {
  body: Record<string, unknown>;
  receivedAt: number;
}

export interface GatewayTestContext {
  /** The Hono app instance (use app.request() for testing) */
  app: ReturnType<typeof createApp>;
  /** Base URL of the mock callback server */
  callbackUrl: string;
  /** All events delivered to the callback server */
  capturedEvents: CapturedEvent[];
  /** Wait until N total events have been captured, with timeout */
  waitForEvents: (
    count: number,
    timeoutMs?: number,
  ) => Promise<CapturedEvent[]>;
  /** Shutdown everything */
  teardown: () => Promise<void>;
}

// ─── Constants ──────────────────────────────────────────────────────────

const GATEWAY_TOKEN = "integration-test-token";
const DAEMON_SECRET = "test-daemon-secret";

const FIXTURES_DIR = path.resolve(__dirname, "../fixtures");
const MOCK_CLAUDE_SRC = path.join(FIXTURES_DIR, "mock-claude.ts");

// ─── Build Mock Claude CLI ─────────────────────────────────────────────

let mockBuilt = false;

export function buildMockClaude(): void {
  if (mockBuilt) return;

  const projectRoot = path.resolve(__dirname, "../../..");

  // Locate tsx binary (available in gateway's node_modules)
  const tsxBin = path.join(projectRoot, "apps/gateway/node_modules/.bin/tsx");

  // Create a shell script named "claude" that runs tsx on the mock TS source.
  // This avoids needing esbuild. The shell script forwards all args and inherits env.
  const claudeScript = path.join(FIXTURES_DIR, "claude");
  const scriptContent = [
    "#!/usr/bin/env bash",
    `exec "${tsxBin}" "${MOCK_CLAUDE_SRC}" "$@"`,
  ].join("\n");

  fs.writeFileSync(claudeScript, scriptContent, { mode: 0o755 });

  mockBuilt = true;
}

// ─── Harness ────────────────────────────────────────────────────────────

export async function startGateway(opts?: {
  scenario?: string;
  maxSessions?: number;
}): Promise<GatewayTestContext> {
  // Build the mock CLI binary
  buildMockClaude();

  // Reset singleton state
  resetProcessManager();

  // Set environment
  const scenario = opts?.scenario ?? "happy_path";
  process.env.GATEWAY_SECRET = GATEWAY_TOKEN;
  process.env.DAEMON_SECRET = DAEMON_SECRET;
  process.env.MOCK_CLAUDE_SCENARIO = scenario;
  process.env.ANTHROPIC_API_KEY = "test-key";

  if (opts?.maxSessions != null) {
    process.env.GATEWAY_MAX_SESSIONS = String(opts.maxSessions);
  }

  // Prepend fixtures dir to PATH so "claude" resolves to our mock
  const originalPath = process.env.PATH;
  process.env.PATH = `${FIXTURES_DIR}:${originalPath}`;

  // ─── Start mock callback server (plain Node http) ───────────────────
  const capturedEvents: CapturedEvent[] = [];
  let eventResolvers: Array<() => void> = [];

  const callbackServer = http.createServer((req, res) => {
    if (req.method === "POST" && req.url === "/api/daemon-event") {
      const chunks: Buffer[] = [];
      req.on("data", (chunk: Buffer) => chunks.push(chunk));
      req.on("end", () => {
        try {
          const body = JSON.parse(Buffer.concat(chunks).toString());
          capturedEvents.push({ body, receivedAt: Date.now() });

          // Resolve any waiters
          const resolvers = [...eventResolvers];
          eventResolvers = [];
          for (const resolve of resolvers) {
            resolve();
          }
        } catch {
          // Ignore parse errors
        }
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
      });
    } else {
      res.writeHead(404);
      res.end("Not found");
    }
  });

  const callbackPort = await new Promise<number>((resolve) => {
    callbackServer.listen(0, () => {
      const addr = callbackServer.address();
      resolve(typeof addr === "object" && addr ? addr.port : 0);
    });
  });

  const callbackUrl = `http://localhost:${callbackPort}`;

  // Point the gateway's result delivery at our mock callback
  process.env.API_CALLBACK_URL = `${callbackUrl}/api/daemon-event`;

  // ─── Create gateway app ─────────────────────────────────────────────
  const app = createApp();

  // ─── Wait helper ────────────────────────────────────────────────────
  function waitForEvents(
    count: number,
    timeoutMs = 15_000,
  ): Promise<CapturedEvent[]> {
    return new Promise<CapturedEvent[]>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(
          new Error(
            `Timed out waiting for ${count} events (got ${capturedEvents.length}) after ${timeoutMs}ms`,
          ),
        );
      }, timeoutMs);

      function check() {
        if (capturedEvents.length >= count) {
          clearTimeout(timer);
          resolve(capturedEvents.slice(0, count));
          return;
        }
        eventResolvers.push(check);
      }

      check();
    });
  }

  // ─── Teardown ───────────────────────────────────────────────────────
  async function teardown(): Promise<void> {
    // Restore environment
    process.env.PATH = originalPath;
    delete process.env.MOCK_CLAUDE_SCENARIO;
    delete process.env.GATEWAY_MAX_SESSIONS;

    // Reset process manager (kills any active sessions)
    resetProcessManager();

    // Close callback server
    await new Promise<void>((resolve) => callbackServer.close(() => resolve()));
  }

  return {
    app,
    callbackUrl,
    capturedEvents,
    waitForEvents,
    teardown,
  };
}

// ─── Request Helpers ──────────────────────────────────────────────────

/** Build a valid ExecutionRequest for testing. */
export function makeExecRequest(
  overrides?: Partial<ExecutionRequest>,
): ExecutionRequest {
  return {
    requestId: `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    threadId: "thread-test-001",
    turnId: "turn-test-001",
    taskId: null,
    workspaceId: "ws-test-001",
    sandboxId: "sandbox-test-001",
    sessionId: null,
    model: "sonnet",
    systemPrompt: "You are a test assistant.",
    userMessage: "Hello from integration test",
    permissionMode: "allowAll",
    mcpConfig: null,
    envVars: {},
    resumeSession: false,
    ...overrides,
  };
}

/** Send a POST /execute request to the gateway using app.request(). */
export async function sendExecute(
  app: ReturnType<typeof createApp>,
  request: ExecutionRequest,
): Promise<Response> {
  return app.request("/execute", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Gateway-Token": GATEWAY_TOKEN,
    },
    body: JSON.stringify(request),
  });
}

/** Send a GET /health request to the gateway using app.request(). */
export async function getHealth(
  app: ReturnType<typeof createApp>,
): Promise<Record<string, unknown>> {
  const res = await app.request("/health");
  return res.json() as Promise<Record<string, unknown>>;
}
