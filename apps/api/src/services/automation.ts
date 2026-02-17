import { eq, and } from "drizzle-orm";
import { automation } from "@fennec/db";
import type { DB } from "../lib/db";
import { NotFoundError, ValidationError } from "../lib/errors";

interface CronTriggerConfig {
  schedule: string;
}

interface PrEventTriggerConfig {
  repositoryId: string;
  events: string[];
}

interface GithubMentionTriggerConfig {
  repositoryId: string;
  mentionPattern: string;
}

interface CreateThreadActionConfig {
  projectId: string;
  repositoryId: string;
  message: string;
  model?: string;
}

interface RunTaskActionConfig {
  taskTemplateId: string;
}

interface SendNotificationActionConfig {
  channel: "email" | "in_app";
  message: string;
}

const VALID_TRIGGER_TYPES = [
  "cron",
  "pr_event",
  "github_mention",
  "manual",
] as const;
const VALID_ACTION_TYPES = [
  "create_thread",
  "run_task",
  "send_notification",
] as const;
const VALID_PR_EVENTS = [
  "opened",
  "merged",
  "commented",
  "closed",
  "review_requested",
];

function validateTriggerConfig(
  triggerType: string,
  config: Record<string, unknown>,
): void {
  switch (triggerType) {
    case "cron": {
      if (!config.schedule || typeof config.schedule !== "string") {
        throw new ValidationError("Cron trigger requires a 'schedule' string");
      }
      break;
    }
    case "pr_event": {
      if (!config.repositoryId || typeof config.repositoryId !== "string") {
        throw new ValidationError("PR event trigger requires 'repositoryId'");
      }
      if (!Array.isArray(config.events) || config.events.length === 0) {
        throw new ValidationError(
          "PR event trigger requires non-empty 'events' array",
        );
      }
      break;
    }
    case "github_mention": {
      if (!config.repositoryId || typeof config.repositoryId !== "string") {
        throw new ValidationError(
          "GitHub mention trigger requires 'repositoryId'",
        );
      }
      if (!config.mentionPattern || typeof config.mentionPattern !== "string") {
        throw new ValidationError(
          "GitHub mention trigger requires 'mentionPattern'",
        );
      }
      break;
    }
    case "manual":
      break;
  }
}

function validateActionConfig(
  actionType: string,
  config: Record<string, unknown>,
): void {
  switch (actionType) {
    case "create_thread": {
      if (!config.projectId || typeof config.projectId !== "string") {
        throw new ValidationError("Create thread action requires 'projectId'");
      }
      if (!config.repositoryId || typeof config.repositoryId !== "string") {
        throw new ValidationError(
          "Create thread action requires 'repositoryId'",
        );
      }
      if (!config.message || typeof config.message !== "string") {
        throw new ValidationError("Create thread action requires 'message'");
      }
      break;
    }
    case "run_task": {
      if (!config.taskTemplateId || typeof config.taskTemplateId !== "string") {
        throw new ValidationError("Run task action requires 'taskTemplateId'");
      }
      break;
    }
    case "send_notification": {
      if (
        !config.channel ||
        !["email", "in_app"].includes(config.channel as string)
      ) {
        throw new ValidationError(
          "Send notification requires 'channel' ('email' or 'in_app')",
        );
      }
      if (!config.message || typeof config.message !== "string") {
        throw new ValidationError("Send notification requires 'message'");
      }
      break;
    }
  }
}

export async function listAutomations({
  db,
  workspaceId,
}: {
  db: DB;
  workspaceId: string;
}) {
  return db
    .select()
    .from(automation)
    .where(eq(automation.workspaceId, workspaceId));
}

export async function getAutomationById({
  db,
  automationId,
  workspaceId,
}: {
  db: DB;
  automationId: string;
  workspaceId: string;
}) {
  const [row] = await db
    .select()
    .from(automation)
    .where(
      and(
        eq(automation.id, automationId),
        eq(automation.workspaceId, workspaceId),
      ),
    );
  if (!row) throw new NotFoundError("Automation", automationId);
  return row;
}

export async function createAutomation({
  db,
  workspaceId,
  name,
  description,
  triggerType,
  triggerConfig,
  actionType,
  actionConfig,
  enabled,
}: {
  db: DB;
  workspaceId: string;
  name: string;
  description?: string;
  triggerType: string;
  triggerConfig: Record<string, unknown>;
  actionType: string;
  actionConfig: Record<string, unknown>;
  enabled?: boolean;
}) {
  if (!name) throw new ValidationError("Name is required");

  if (
    !VALID_TRIGGER_TYPES.includes(
      triggerType as (typeof VALID_TRIGGER_TYPES)[number],
    )
  ) {
    throw new ValidationError(
      `Invalid trigger type "${triggerType}". Must be one of: ${VALID_TRIGGER_TYPES.join(", ")}`,
    );
  }

  if (
    !VALID_ACTION_TYPES.includes(
      actionType as (typeof VALID_ACTION_TYPES)[number],
    )
  ) {
    throw new ValidationError(
      `Invalid action type "${actionType}". Must be one of: ${VALID_ACTION_TYPES.join(", ")}`,
    );
  }

  validateTriggerConfig(triggerType, triggerConfig);
  validateActionConfig(actionType, actionConfig);

  const [row] = await db
    .insert(automation)
    .values({
      workspaceId,
      name,
      description,
      triggerType: triggerType as (typeof VALID_TRIGGER_TYPES)[number],
      triggerConfig,
      actionType: actionType as (typeof VALID_ACTION_TYPES)[number],
      actionConfig,
      enabled: enabled ?? false,
    })
    .returning();

  return row;
}

export async function updateAutomation({
  db,
  automationId,
  workspaceId,
  updates,
}: {
  db: DB;
  automationId: string;
  workspaceId: string;
  updates: Partial<{
    name: string;
    description: string;
    triggerType: "cron" | "pr_event" | "github_mention" | "manual";
    triggerConfig: Record<string, unknown>;
    actionType: "create_thread" | "run_task" | "send_notification";
    actionConfig: Record<string, unknown>;
    enabled: boolean;
    nextRunAt: Date | null;
    lastRunAt: Date | null;
  }>;
}) {
  if (updates.triggerType && updates.triggerConfig) {
    validateTriggerConfig(updates.triggerType, updates.triggerConfig);
  } else if (updates.triggerConfig && !updates.triggerType) {
    // Fetch existing trigger type and validate new config against it
    const existing = await getAutomationById({ db, automationId, workspaceId });
    if (!existing.triggerType) {
      throw new ValidationError(
        "Cannot update config without existing trigger type",
      );
    }
    validateTriggerConfig(existing.triggerType, updates.triggerConfig);
  }
  if (updates.actionType && updates.actionConfig) {
    validateActionConfig(updates.actionType, updates.actionConfig);
  } else if (updates.actionConfig && !updates.actionType) {
    // Fetch existing action type and validate new config against it
    const existing = await getAutomationById({ db, automationId, workspaceId });
    if (!existing.actionType) {
      throw new ValidationError(
        "Cannot update config without existing action type",
      );
    }
    validateActionConfig(existing.actionType, updates.actionConfig);
  }

  const [row] = await db
    .update(automation)
    .set(updates)
    .where(
      and(
        eq(automation.id, automationId),
        eq(automation.workspaceId, workspaceId),
      ),
    )
    .returning();

  if (!row) throw new NotFoundError("Automation", automationId);
  return row;
}

export async function deleteAutomation({
  db,
  automationId,
  workspaceId,
}: {
  db: DB;
  automationId: string;
  workspaceId: string;
}) {
  const [row] = await db
    .delete(automation)
    .where(
      and(
        eq(automation.id, automationId),
        eq(automation.workspaceId, workspaceId),
      ),
    )
    .returning();

  if (!row) throw new NotFoundError("Automation", automationId);
  return row;
}

export async function toggleAutomation({
  db,
  automationId,
  workspaceId,
}: {
  db: DB;
  automationId: string;
  workspaceId: string;
}) {
  const existing = await getAutomationById({ db, automationId, workspaceId });
  const [row] = await db
    .update(automation)
    .set({ enabled: !existing.enabled })
    .where(
      and(
        eq(automation.id, automationId),
        eq(automation.workspaceId, workspaceId),
      ),
    )
    .returning();

  if (!row) throw new NotFoundError("Automation", automationId);
  return row;
}
