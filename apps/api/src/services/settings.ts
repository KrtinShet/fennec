import { eq, and } from "drizzle-orm";
import { workspaceSetting } from "@fennec/db";
import type { DB } from "../lib/db";

// ─── In-Memory Cache ────────────────────────────────────────────────────

interface CacheEntry {
  value: unknown;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 60_000; // 1 minute
const settingsCache = new Map<string, CacheEntry>();

function cacheKey(workspaceId: string, key: string): string {
  return `${workspaceId}:${key}`;
}

function getCached(workspaceId: string, key: string): unknown | undefined {
  const entry = settingsCache.get(cacheKey(workspaceId, key));
  if (!entry) return undefined;
  if (Date.now() >= entry.expiresAt) {
    settingsCache.delete(cacheKey(workspaceId, key));
    return undefined;
  }
  return entry.value;
}

function setCache(workspaceId: string, key: string, value: unknown): void {
  settingsCache.set(cacheKey(workspaceId, key), {
    value,
    expiresAt: Date.now() + DEFAULT_TTL_MS,
  });
}

function invalidateCache(workspaceId: string, key?: string): void {
  if (key) {
    settingsCache.delete(cacheKey(workspaceId, key));
  } else {
    for (const k of settingsCache.keys()) {
      if (k.startsWith(`${workspaceId}:`)) {
        settingsCache.delete(k);
      }
    }
  }
}

// ─── Default Settings ───────────────────────────────────────────────────

const SETTING_DEFAULTS: Record<string, unknown> = {
  "agent.defaultModel": "sonnet",
  "agent.defaultHarness": "claudeCode",
  "agent.maxConcurrentTasks": 3,
  "agent.maxTokenBudget": 8000,
  "agent.permissionMode": "full",
  "agent.provider": "claude",
  "agent.models": [],
  "workspace.theme": "dark",
  "workspace.notifications": true,
};

// ─── Service Functions ──────────────────────────────────────────────────

export async function getSettings({
  db,
  workspaceId,
}: {
  db: DB;
  workspaceId: string;
}): Promise<Record<string, unknown>> {
  const rows = await db
    .select()
    .from(workspaceSetting)
    .where(eq(workspaceSetting.workspaceId, workspaceId));

  const result: Record<string, unknown> = { ...SETTING_DEFAULTS };
  for (const row of rows) {
    result[row.key] = row.value;
    setCache(workspaceId, row.key, row.value);
  }
  return result;
}

export async function getSetting({
  db,
  workspaceId,
  key,
}: {
  db: DB;
  workspaceId: string;
  key: string;
}): Promise<unknown> {
  const cached = getCached(workspaceId, key);
  if (cached !== undefined) return cached;

  const [row] = await db
    .select()
    .from(workspaceSetting)
    .where(
      and(
        eq(workspaceSetting.workspaceId, workspaceId),
        eq(workspaceSetting.key, key),
      ),
    )
    .limit(1);

  if (row) {
    setCache(workspaceId, key, row.value);
    return row.value;
  }

  return SETTING_DEFAULTS[key] ?? null;
}

export async function upsertSetting({
  db,
  workspaceId,
  key,
  value,
}: {
  db: DB;
  workspaceId: string;
  key: string;
  value: unknown;
}): Promise<{ key: string; value: unknown }> {
  const [row] = await db
    .select()
    .from(workspaceSetting)
    .where(
      and(
        eq(workspaceSetting.workspaceId, workspaceId),
        eq(workspaceSetting.key, key),
      ),
    )
    .limit(1);

  if (row) {
    await db
      .update(workspaceSetting)
      .set({ value })
      .where(eq(workspaceSetting.id, row.id));
  } else {
    await db.insert(workspaceSetting).values({ workspaceId, key, value });
  }

  invalidateCache(workspaceId, key);
  setCache(workspaceId, key, value);

  return { key, value };
}

export async function upsertSettings({
  db,
  workspaceId,
  settings,
}: {
  db: DB;
  workspaceId: string;
  settings: Record<string, unknown>;
}): Promise<Record<string, unknown>> {
  for (const [key, value] of Object.entries(settings)) {
    await upsertSetting({ db, workspaceId, key, value });
  }
  return settings;
}

export async function deleteSetting({
  db,
  workspaceId,
  key,
}: {
  db: DB;
  workspaceId: string;
  key: string;
}): Promise<void> {
  await db
    .delete(workspaceSetting)
    .where(
      and(
        eq(workspaceSetting.workspaceId, workspaceId),
        eq(workspaceSetting.key, key),
      ),
    );
  invalidateCache(workspaceId, key);
}
