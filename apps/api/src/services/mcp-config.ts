import { eq, and } from "drizzle-orm";
import { mcpServer } from "@fennec/db";
import type { DB } from "../lib/db";
import { NotFoundError, ValidationError, ConflictError } from "../lib/errors";

export async function listMcpServers({
  db,
  repositoryId,
}: {
  db: DB;
  repositoryId: string;
}) {
  return db
    .select()
    .from(mcpServer)
    .where(eq(mcpServer.repositoryId, repositoryId));
}

export async function createMcpServer({
  db,
  repositoryId,
  name,
  command,
  args,
  env,
  transport,
}: {
  db: DB;
  repositoryId: string;
  name: string;
  command: string;
  args?: string[];
  env?: Record<string, string>;
  transport?: string;
}) {
  if (!name || !command) {
    throw new ValidationError("Name and command are required");
  }

  const existing = await db
    .select({ id: mcpServer.id })
    .from(mcpServer)
    .where(
      and(eq(mcpServer.repositoryId, repositoryId), eq(mcpServer.name, name)),
    );

  if (existing.length > 0) {
    throw new ConflictError(`MCP server "${name}" already exists`);
  }

  const [row] = await db
    .insert(mcpServer)
    .values({
      repositoryId,
      name,
      command,
      args: args ?? [],
      env: env ?? {},
      transport: transport ?? "stdio",
    })
    .returning();

  return row;
}

export async function updateMcpServer({
  db,
  mcpServerId,
  updates,
}: {
  db: DB;
  mcpServerId: string;
  updates: Partial<{
    name: string;
    command: string;
    args: string[];
    env: Record<string, string>;
    transport: string;
  }>;
}) {
  if (Object.keys(updates).length === 0) {
    throw new ValidationError("No fields to update");
  }

  const [row] = await db
    .update(mcpServer)
    .set(updates)
    .where(eq(mcpServer.id, mcpServerId))
    .returning();

  if (!row) throw new NotFoundError("McpServer", mcpServerId);
  return row;
}

export async function deleteMcpServer({
  db,
  mcpServerId,
}: {
  db: DB;
  mcpServerId: string;
}) {
  const [row] = await db
    .delete(mcpServer)
    .where(eq(mcpServer.id, mcpServerId))
    .returning();

  if (!row) throw new NotFoundError("McpServer", mcpServerId);
  return row;
}
