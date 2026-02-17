import { eq, and } from "drizzle-orm";
import { webhookFlowMapping } from "@fennec/db";
import type { DB } from "../lib/db";
import { NotFoundError } from "../lib/errors";

export async function getWebhookMappings({
  db,
  workspaceId,
}: {
  db: DB;
  workspaceId: string;
}): Promise<(typeof webhookFlowMapping.$inferSelect)[]> {
  return db
    .select()
    .from(webhookFlowMapping)
    .where(eq(webhookFlowMapping.workspaceId, workspaceId));
}

export async function getWebhookMappingsByEventType({
  db,
  workspaceId,
  eventType,
}: {
  db: DB;
  workspaceId: string;
  eventType: string;
}): Promise<(typeof webhookFlowMapping.$inferSelect)[]> {
  return db
    .select()
    .from(webhookFlowMapping)
    .where(
      and(
        eq(webhookFlowMapping.workspaceId, workspaceId),
        eq(webhookFlowMapping.eventType, eventType),
        eq(webhookFlowMapping.enabled, true),
      ),
    );
}

export async function createWebhookMapping({
  db,
  workspaceId,
  eventType,
  flowId,
  enabled,
  config,
}: {
  db: DB;
  workspaceId: string;
  eventType: string;
  flowId: string;
  enabled?: boolean;
  config?: Record<string, unknown>;
}): Promise<typeof webhookFlowMapping.$inferSelect> {
  const [row] = await db
    .insert(webhookFlowMapping)
    .values({
      workspaceId,
      eventType,
      flowId,
      enabled: enabled ?? true,
      config: config ?? null,
    })
    .returning();
  return row!;
}

export async function getWebhookMappingById({
  db,
  mappingId,
}: {
  db: DB;
  mappingId: string;
}): Promise<typeof webhookFlowMapping.$inferSelect> {
  const [row] = await db
    .select()
    .from(webhookFlowMapping)
    .where(eq(webhookFlowMapping.id, mappingId))
    .limit(1);

  if (!row) {
    throw new NotFoundError("Webhook mapping", mappingId);
  }

  return row;
}

export async function updateWebhookMapping({
  db,
  mappingId,
  updates,
}: {
  db: DB;
  mappingId: string;
  updates: Partial<{
    eventType: string;
    flowId: string;
    enabled: boolean;
    config: Record<string, unknown>;
  }>;
}): Promise<typeof webhookFlowMapping.$inferSelect> {
  const [row] = await db
    .update(webhookFlowMapping)
    .set(updates)
    .where(eq(webhookFlowMapping.id, mappingId))
    .returning();

  if (!row) {
    throw new NotFoundError("Webhook mapping", mappingId);
  }

  return row;
}

export async function deleteWebhookMapping({
  db,
  mappingId,
}: {
  db: DB;
  mappingId: string;
}): Promise<void> {
  const result = await db
    .delete(webhookFlowMapping)
    .where(eq(webhookFlowMapping.id, mappingId))
    .returning();

  if (result.length === 0) {
    throw new NotFoundError("Webhook mapping", mappingId);
  }
}
