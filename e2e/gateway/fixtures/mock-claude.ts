#!/usr/bin/env node
/**
 * Mock Claude CLI binary for gateway integration tests.
 *
 * Accepts the same CLI arguments as `claude`:
 *   --output-format stream-json
 *   --resume <sessionId>
 *   --model <model>
 *   --system-prompt <prompt>
 *
 * Reads stdin (user message), then emits stream-json events to stdout
 * based on the MOCK_CLAUDE_SCENARIO environment variable.
 *
 * Scenarios:
 *   happy_path - emit assistant message + tool_use + turn_complete, exit 0
 *   crash      - emit 2 events then exit code 1
 *   slow       - 500ms delay between events, then exit 0
 *   resume     - echo back the --resume sessionId as assistant message, exit 0
 */

import { parseArgs } from "node:util";

// ─── Parse CLI Args ──────────────────────────────────────────────────────

const { values } = parseArgs({
  options: {
    "output-format": { type: "string" },
    resume: { type: "string" },
    model: { type: "string" },
    "system-prompt": { type: "string" },
  },
  strict: false,
  allowPositionals: true,
});

const scenario = process.env.MOCK_CLAUDE_SCENARIO ?? "happy_path";
const resumeSessionId = values["resume"] as string | undefined;

// ─── Helpers ────────────────────────────────────────────────────────────

function emit(event: Record<string, unknown>): void {
  process.stdout.write(JSON.stringify(event) + "\n");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Read all of stdin before emitting (simulates Claude reading the prompt)
async function readStdin(): Promise<string> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    process.stdin.on("data", (chunk) => chunks.push(chunk));
    process.stdin.on("end", () => resolve(Buffer.concat(chunks).toString()));
    // If stdin is already ended, resolve immediately
    if (process.stdin.readableEnded) {
      resolve(Buffer.concat(chunks).toString());
    }
  });
}

// ─── Scenarios ──────────────────────────────────────────────────────────

async function happyPath(): Promise<void> {
  await readStdin();

  emit({ type: "assistant", content: "I'll help you with that." });
  emit({
    type: "tool_use",
    name: "read_file",
    input: { path: "/test/file.ts" },
    id: "tool-001",
  });
  emit({
    type: "result",
    content: "File contents here",
    tool_use_id: "tool-001",
  });
  emit({ type: "assistant", content: "Done! The task is complete." });

  process.exit(0);
}

async function crash(): Promise<void> {
  await readStdin();

  emit({ type: "assistant", content: "Starting work..." });
  emit({
    type: "tool_use",
    name: "write_file",
    input: { path: "/test/out.ts", content: "x" },
    id: "tool-002",
  });

  // Crash after 2 events
  process.exit(1);
}

async function slow(): Promise<void> {
  await readStdin();

  emit({ type: "assistant", content: "Working slowly..." });
  await sleep(500);
  emit({
    type: "tool_use",
    name: "read_file",
    input: { path: "/slow.ts" },
    id: "tool-003",
  });
  await sleep(500);
  emit({ type: "assistant", content: "Finally done." });

  process.exit(0);
}

async function resume(): Promise<void> {
  await readStdin();

  // Echo back the session ID from --resume to prove it was received
  emit({
    type: "assistant",
    content: `Resumed session: ${resumeSessionId ?? "none"}`,
  });

  process.exit(0);
}

// ─── Main ───────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  switch (scenario) {
    case "happy_path":
      await happyPath();
      break;
    case "crash":
      await crash();
      break;
    case "slow":
      await slow();
      break;
    case "resume":
      await resume();
      break;
    default:
      process.stderr.write(`Unknown scenario: ${scenario}\n`);
      process.exit(2);
  }
}

main().catch((err) => {
  process.stderr.write(`Mock Claude CLI error: ${err}\n`);
  process.exit(2);
});
