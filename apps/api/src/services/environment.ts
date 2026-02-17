import { eq, and } from "drizzle-orm";
import { environmentVariable } from "@fennec/db";
import { encryptValue, decryptValue } from "@fennec/utils";
import type { DB } from "../lib/db";
import { NotFoundError, ValidationError, ConflictError } from "../lib/errors";

const ENV_KEY_REGEX = /^[A-Z][A-Z0-9_]*$/;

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

function validateKey(key: string): void {
  if (!ENV_KEY_REGEX.test(key)) {
    throw new ValidationError(
      `Invalid environment variable key "${key}". Must be uppercase, alphanumeric with underscores, starting with a letter.`,
    );
  }
}

export async function listEnvVars({
  db,
  repositoryId,
}: {
  db: DB;
  repositoryId: string;
}) {
  const rows = await db
    .select()
    .from(environmentVariable)
    .where(eq(environmentVariable.repositoryId, repositoryId));

  const encryptionKey = getEncryptionKey();

  return rows.map((row) => {
    const decrypted = decryptValue(row.encryptedValue, encryptionKey);
    return {
      id: row.id,
      repositoryId: row.repositoryId,
      key: row.key,
      maskedValue: maskValue(decrypted),
      isSecret: row.isSecret,
      description: row.description,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  });
}

export async function createEnvVar({
  db,
  repositoryId,
  key,
  value,
  isSecret,
  description,
}: {
  db: DB;
  repositoryId: string;
  key: string;
  value: string;
  isSecret?: boolean;
  description?: string;
}) {
  validateKey(key);

  const existing = await db
    .select({ id: environmentVariable.id })
    .from(environmentVariable)
    .where(
      and(
        eq(environmentVariable.repositoryId, repositoryId),
        eq(environmentVariable.key, key),
      ),
    );

  if (existing.length > 0) {
    throw new ConflictError(`Environment variable "${key}" already exists`);
  }

  const encryptionKey = getEncryptionKey();
  const encryptedValue = encryptValue(value, encryptionKey);

  const [row] = await db
    .insert(environmentVariable)
    .values({
      repositoryId,
      key,
      encryptedValue,
      isSecret: isSecret ?? true,
      description,
    })
    .returning();

  return {
    id: row.id,
    repositoryId: row.repositoryId,
    key: row.key,
    maskedValue: maskValue(value),
    isSecret: row.isSecret,
    description: row.description,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function updateEnvVar({
  db,
  envVarId,
  repositoryId,
  value,
  isSecret,
  description,
}: {
  db: DB;
  envVarId: string;
  repositoryId: string;
  value?: string;
  isSecret?: boolean;
  description?: string;
}) {
  const updates: Record<string, unknown> = {};

  if (value !== undefined) {
    const encryptionKey = getEncryptionKey();
    updates.encryptedValue = encryptValue(value, encryptionKey);
  }
  if (isSecret !== undefined) updates.isSecret = isSecret;
  if (description !== undefined) updates.description = description;

  if (Object.keys(updates).length === 0) {
    throw new ValidationError("No fields to update");
  }

  // Ownership check: only update if env var belongs to the repository
  const [row] = await db
    .update(environmentVariable)
    .set(updates)
    .where(
      and(
        eq(environmentVariable.id, envVarId),
        eq(environmentVariable.repositoryId, repositoryId),
      ),
    )
    .returning();

  if (!row) throw new NotFoundError("EnvironmentVariable", envVarId);

  const encryptionKey = getEncryptionKey();
  const decrypted = decryptValue(row.encryptedValue, encryptionKey);

  return {
    id: row.id,
    repositoryId: row.repositoryId,
    key: row.key,
    maskedValue: maskValue(decrypted),
    isSecret: row.isSecret,
    description: row.description,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function deleteEnvVar({
  db,
  envVarId,
  repositoryId,
}: {
  db: DB;
  envVarId: string;
  repositoryId: string;
}) {
  // Ownership check: only delete if env var belongs to the repository
  const [row] = await db
    .delete(environmentVariable)
    .where(
      and(
        eq(environmentVariable.id, envVarId),
        eq(environmentVariable.repositoryId, repositoryId),
      ),
    )
    .returning();

  if (!row) throw new NotFoundError("EnvironmentVariable", envVarId);
  return row;
}

export async function getDecryptedEnvVars({
  db,
  repositoryId,
}: {
  db: DB;
  repositoryId: string;
}): Promise<Record<string, string>> {
  const rows = await db
    .select()
    .from(environmentVariable)
    .where(eq(environmentVariable.repositoryId, repositoryId));

  const encryptionKey = getEncryptionKey();
  const result: Record<string, string> = {};

  for (const row of rows) {
    result[row.key] = decryptValue(row.encryptedValue, encryptionKey);
  }

  return result;
}
