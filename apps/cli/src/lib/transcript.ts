import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";

export interface TranscriptEntry {
  type: string;
  role?: string;
  content?: string;
  timestamp?: string;
  [key: string]: unknown;
}

/**
 * Convert API messages to Claude Code .jsonl format entries.
 */
export function messagesToJsonl(
  messages: {
    role?: string | null;
    content?: string | null;
    createdAt?: string | null;
  }[],
): TranscriptEntry[] {
  return messages.map((msg) => ({
    type: msg.role === "assistant" ? "assistant" : "human",
    role: msg.role ?? "user",
    content: msg.content ?? "",
    timestamp: msg.createdAt ?? new Date().toISOString(),
  }));
}

/**
 * Compute a project hash from a repository path, matching Claude Code's convention.
 */
export function computeProjectHash(repoPath: string): string {
  return crypto
    .createHash("sha256")
    .update(repoPath)
    .digest("hex")
    .slice(0, 16);
}

/**
 * Write transcript entries to a .jsonl file in Claude's projects directory.
 */
export function writeTranscript({
  repoPath,
  sessionId,
  entries,
}: {
  repoPath: string;
  sessionId: string;
  entries: TranscriptEntry[];
}): string {
  const hash = computeProjectHash(repoPath);
  const dir = path.join(os.homedir(), ".claude", "projects", hash);
  fs.mkdirSync(dir, { recursive: true });

  const filePath = path.join(dir, `${sessionId}.jsonl`);
  const content = entries.map((e) => JSON.stringify(e)).join("\n") + "\n";
  fs.writeFileSync(filePath, content);

  return filePath;
}

/**
 * Read transcript entries from a .jsonl file.
 */
export function readTranscript(filePath: string): TranscriptEntry[] {
  if (!fs.existsSync(filePath)) return [];
  const content = fs.readFileSync(filePath, "utf-8").trim();
  if (!content) return [];
  return content.split("\n").map((line) => JSON.parse(line) as TranscriptEntry);
}

/**
 * Get entries newer than a given timestamp.
 */
export function getNewEntries(
  entries: TranscriptEntry[],
  sinceTimestamp: string,
): TranscriptEntry[] {
  const since = new Date(sinceTimestamp).getTime();
  return entries.filter((e) => {
    if (!e.timestamp) return false;
    return new Date(e.timestamp).getTime() > since;
  });
}
