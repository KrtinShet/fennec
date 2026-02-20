import { eq, and } from "drizzle-orm";
import { credential } from "@fennec/db";
import { encryptValue, decryptValue } from "@fennec/utils";
import type { DB } from "../lib/db";
import { NotFoundError, ValidationError, ConflictError } from "../lib/errors";

const VALID_PROVIDERS = [
  "claude",
  "gemini",
  "codex",
  "amp",
  "opencode",
  "glm",
  "minimax",
  "openai",
] as const;
const VALID_TYPES = ["api_key", "oauth", "platform"] as const;

function getEncryptionKey(): string {
  const key = process.env.ENCRYPTION_SECRET;
  if (!key)
    throw new Error("ENCRYPTION_SECRET environment variable is required");
  return key;
}

function maskValue(value: string): string {
  if (value.length <= 4) return "****";
  return "****" + value.slice(-4);
}

export async function listCredentials({
  db,
  workspaceId,
}: {
  db: DB;
  workspaceId: string;
}) {
  const rows = await db
    .select()
    .from(credential)
    .where(eq(credential.workspaceId, workspaceId));

  const encryptionKey = getEncryptionKey();

  return rows.map((row) => ({
    id: row.id,
    workspaceId: row.workspaceId,
    provider: row.provider,
    type: row.type,
    maskedValue: row.encryptedValue
      ? maskValue(decryptValue(row.encryptedValue, encryptionKey))
      : null,
    status: row.status,
    lastValidatedAt: row.lastValidatedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }));
}

export async function createCredential({
  db,
  workspaceId,
  provider,
  type,
  value,
}: {
  db: DB;
  workspaceId: string;
  provider: string;
  type: string;
  value?: string;
}) {
  if (!VALID_PROVIDERS.includes(provider as (typeof VALID_PROVIDERS)[number])) {
    throw new ValidationError(
      `Invalid provider "${provider}". Must be one of: ${VALID_PROVIDERS.join(", ")}`,
    );
  }

  if (!VALID_TYPES.includes(type as (typeof VALID_TYPES)[number])) {
    throw new ValidationError(
      `Invalid type "${type}". Must be one of: ${VALID_TYPES.join(", ")}`,
    );
  }

  if (type !== "platform" && !value) {
    throw new ValidationError(
      `Value is required for credential type "${type}"`,
    );
  }

  const existing = await db
    .select({ id: credential.id })
    .from(credential)
    .where(
      and(
        eq(credential.workspaceId, workspaceId),
        eq(credential.provider, provider),
      ),
    );

  if (existing.length > 0) {
    throw new ConflictError(
      `Credential for provider "${provider}" already exists in this workspace`,
    );
  }

  const encryptionKey = getEncryptionKey();
  const encryptedValue =
    value && type !== "platform" ? encryptValue(value, encryptionKey) : null;

  const [row] = await db
    .insert(credential)
    .values({
      workspaceId,
      provider,
      type: type as (typeof VALID_TYPES)[number],
      encryptedValue,
    })
    .returning();

  return {
    id: row.id,
    workspaceId: row.workspaceId,
    provider: row.provider,
    type: row.type,
    maskedValue: value ? maskValue(value) : null,
    status: row.status,
    lastValidatedAt: row.lastValidatedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function updateCredential({
  db,
  credentialId,
  workspaceId,
  value,
  type,
}: {
  db: DB;
  credentialId: string;
  workspaceId: string;
  value?: string;
  type?: string;
}) {
  const updates: Record<string, unknown> = {};

  if (type !== undefined) {
    if (!VALID_TYPES.includes(type as (typeof VALID_TYPES)[number])) {
      throw new ValidationError(
        `Invalid type "${type}". Must be one of: ${VALID_TYPES.join(", ")}`,
      );
    }
    updates.type = type;
  }

  if (value !== undefined) {
    const encryptionKey = getEncryptionKey();
    updates.encryptedValue = encryptValue(value, encryptionKey);
    updates.status = "untested";
  }

  if (Object.keys(updates).length === 0) {
    throw new ValidationError("No fields to update");
  }

  // Ownership check: only update if credential belongs to the workspace
  const [row] = await db
    .update(credential)
    .set(updates)
    .where(
      and(
        eq(credential.id, credentialId),
        eq(credential.workspaceId, workspaceId),
      ),
    )
    .returning();

  if (!row) throw new NotFoundError("Credential", credentialId);

  const encryptionKey = getEncryptionKey();

  return {
    id: row.id,
    workspaceId: row.workspaceId,
    provider: row.provider,
    type: row.type,
    maskedValue: row.encryptedValue
      ? maskValue(decryptValue(row.encryptedValue, encryptionKey))
      : null,
    status: row.status,
    lastValidatedAt: row.lastValidatedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function deleteCredential({
  db,
  credentialId,
  workspaceId,
}: {
  db: DB;
  credentialId: string;
  workspaceId: string;
}) {
  // Ownership check: only delete if credential belongs to the workspace
  const [row] = await db
    .delete(credential)
    .where(
      and(
        eq(credential.id, credentialId),
        eq(credential.workspaceId, workspaceId),
      ),
    )
    .returning();

  if (!row) throw new NotFoundError("Credential", credentialId);
  return row;
}

export async function getDecryptedCredential({
  db,
  workspaceId,
  provider,
}: {
  db: DB;
  workspaceId: string;
  provider: string;
}): Promise<{ type: string; value: string | null }> {
  const [row] = await db
    .select()
    .from(credential)
    .where(
      and(
        eq(credential.workspaceId, workspaceId),
        eq(credential.provider, provider),
      ),
    );

  if (!row) throw new NotFoundError("Credential", `${workspaceId}/${provider}`);

  if (!row.encryptedValue || row.type === "platform") {
    return { type: row.type, value: null };
  }

  const encryptionKey = getEncryptionKey();
  return {
    type: row.type,
    value: decryptValue(row.encryptedValue, encryptionKey),
  };
}
