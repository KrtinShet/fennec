import fs from "node:fs";
import path from "node:path";
import os from "node:os";

export interface SessionManifest {
  threadId: string;
  sessionId: string;
  branch: string;
  pulledAt: string;
  lastSyncedCommit: string;
  lastPushedAt?: string;
  apiEndpoint: string;
  repoPath: string;
  ended?: boolean;
}

const SESSIONS_DIR = path.join(os.homedir(), ".fennec", "sessions");

export function getSessionDir(threadId: string): string {
  return path.join(SESSIONS_DIR, threadId);
}

export function getRepoDir(threadId: string): string {
  return path.join(getSessionDir(threadId), "repo");
}

export function getManifestPath(threadId: string): string {
  return path.join(getSessionDir(threadId), "manifest.json");
}

export function loadManifest(threadId: string): SessionManifest | null {
  const manifestPath = getManifestPath(threadId);
  try {
    const raw = fs.readFileSync(manifestPath, "utf-8");
    return JSON.parse(raw) as SessionManifest;
  } catch {
    return null;
  }
}

export function saveManifest(manifest: SessionManifest): void {
  const dir = getSessionDir(manifest.threadId);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    getManifestPath(manifest.threadId),
    JSON.stringify(manifest, null, 2),
  );
}

/**
 * Detect a session manifest from the current working directory ancestry
 * or from known sessions matching the cwd.
 */
export function detectManifestFromCwd(): SessionManifest | null {
  const cwd = process.cwd();

  // Check if cwd is inside a known session repo
  if (fs.existsSync(SESSIONS_DIR)) {
    const sessions = fs.readdirSync(SESSIONS_DIR);
    for (const threadId of sessions) {
      const repoDir = getRepoDir(threadId);
      if (cwd.startsWith(repoDir)) {
        return loadManifest(threadId);
      }
    }
  }

  // Walk up directories looking for manifest.json
  let dir = cwd;
  while (dir !== path.dirname(dir)) {
    const candidate = path.join(dir, "manifest.json");
    if (fs.existsSync(candidate)) {
      try {
        const raw = fs.readFileSync(candidate, "utf-8");
        const manifest = JSON.parse(raw) as SessionManifest;
        if (manifest.threadId && manifest.sessionId) return manifest;
      } catch {
        // not a valid manifest
      }
    }
    dir = path.dirname(dir);
  }

  return null;
}

/**
 * List all session manifests.
 */
export function listSessions(): SessionManifest[] {
  if (!fs.existsSync(SESSIONS_DIR)) return [];
  const sessions = fs.readdirSync(SESSIONS_DIR);
  const manifests: SessionManifest[] = [];
  for (const threadId of sessions) {
    const m = loadManifest(threadId);
    if (m) manifests.push(m);
  }
  return manifests;
}
