import { eq, and } from "drizzle-orm";
import { integration, integrationNotification } from "@fennec/db";
import type { DB } from "../../lib/db";
import type { IIntegration, NotificationPayload } from "./base";
import { SlackIntegration } from "./slack";
import { TelegramIntegration } from "./telegram";

export type { IIntegration, NotificationPayload } from "./base";

// ─── Integration Registry ────────────────────────────────────────────────

const INTEGRATION_TYPES: Record<string, () => IIntegration> = {
  slack: () => new SlackIntegration(),
  telegram: () => new TelegramIntegration(),
};

export function createIntegrationInstance(type: string): IIntegration {
  const factory = INTEGRATION_TYPES[type];
  if (!factory) throw new Error(`Unknown integration type: ${type}`);
  return factory();
}

// ─── CRUD ────────────────────────────────────────────────────────────────

export async function getIntegrations({
  db,
  workspaceId,
}: {
  db: DB;
  workspaceId: string;
}) {
  return db
    .select()
    .from(integration)
    .where(eq(integration.workspaceId, workspaceId));
}

export async function getIntegration({
  db,
  integrationId,
}: {
  db: DB;
  integrationId: string;
}) {
  const [row] = await db
    .select()
    .from(integration)
    .where(eq(integration.id, integrationId))
    .limit(1);
  return row ?? null;
}

export async function createIntegration({
  db,
  workspaceId,
  type,
  name,
  config,
}: {
  db: DB;
  workspaceId: string;
  type: string;
  name: string;
  config: Record<string, unknown>;
}) {
  // Validate type
  if (!INTEGRATION_TYPES[type]) {
    throw new Error(`Unsupported integration type: ${type}`);
  }

  // Validate config via the integration instance
  const instance = createIntegrationInstance(type);
  await instance.configure(config);

  const [row] = await db
    .insert(integration)
    .values({
      workspaceId,
      type,
      name,
      config,
      status: "active",
    })
    .returning();
  return row!;
}

export async function updateIntegration({
  db,
  integrationId,
  updates,
}: {
  db: DB;
  integrationId: string;
  updates: Partial<{
    name: string;
    config: Record<string, unknown>;
    status: "active" | "inactive" | "error";
  }>;
}) {
  const [row] = await db
    .update(integration)
    .set(updates)
    .where(eq(integration.id, integrationId))
    .returning();
  return row!;
}

export async function deleteIntegration({
  db,
  integrationId,
}: {
  db: DB;
  integrationId: string;
}) {
  await db.delete(integration).where(eq(integration.id, integrationId));
}

export async function testIntegration({
  db,
  integrationId,
}: {
  db: DB;
  integrationId: string;
}) {
  const row = await getIntegration({ db, integrationId });
  if (!row) throw new Error("Integration not found");

  const instance = createIntegrationInstance(row.type);
  await instance.configure(row.config as Record<string, unknown>);

  const result = await instance.sendNotification({
    event: "test",
    title: "Test Notification",
    message: "This is a test notification from Fennec.",
  });

  // Update lastUsedAt
  await db
    .update(integration)
    .set({ lastUsedAt: new Date(), status: "active", lastError: null })
    .where(eq(integration.id, integrationId));

  return result;
}

// ─── Notification Preferences ────────────────────────────────────────────

export async function getNotificationPreferences({
  db,
  integrationId,
}: {
  db: DB;
  integrationId: string;
}) {
  return db
    .select()
    .from(integrationNotification)
    .where(eq(integrationNotification.integrationId, integrationId));
}

export async function setNotificationPreference({
  db,
  integrationId,
  event,
  channel,
  enabled,
}: {
  db: DB;
  integrationId: string;
  event: string;
  channel?: string;
  enabled: boolean;
}) {
  // Upsert: check if exists
  const existing = await db
    .select()
    .from(integrationNotification)
    .where(
      and(
        eq(integrationNotification.integrationId, integrationId),
        eq(integrationNotification.event, event),
      ),
    )
    .limit(1);

  if (existing.length > 0) {
    const [row] = await db
      .update(integrationNotification)
      .set({ enabled, channel: channel ?? null })
      .where(eq(integrationNotification.id, existing[0]!.id))
      .returning();
    return row!;
  }

  const [row] = await db
    .insert(integrationNotification)
    .values({
      integrationId,
      event,
      channel: channel ?? null,
      enabled,
    })
    .returning();
  return row!;
}

// ─── Send Notification (cross-cutting) ───────────────────────────────────

export async function sendWorkspaceNotification({
  db,
  workspaceId,
  payload,
}: {
  db: DB;
  workspaceId: string;
  payload: NotificationPayload;
}) {
  const integrations = await db
    .select()
    .from(integration)
    .where(
      and(
        eq(integration.workspaceId, workspaceId),
        eq(integration.status, "active"),
      ),
    );

  const results = [];

  for (const row of integrations) {
    try {
      const instance = createIntegrationInstance(row.type);
      await instance.configure(row.config as Record<string, unknown>);
      const result = await instance.sendNotification(payload);
      results.push({ integrationId: row.id, ...result });
    } catch (error) {
      // Mark integration as errored
      await db
        .update(integration)
        .set({
          lastError: error instanceof Error ? error.message : "Unknown error",
          status: "error",
        })
        .where(eq(integration.id, row.id));

      results.push({
        integrationId: row.id,
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  return results;
}
