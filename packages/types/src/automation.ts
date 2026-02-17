export type AutomationTriggerType =
  | "cron"
  | "pr_event"
  | "github_mention"
  | "manual";

export type AutomationActionType =
  | "create_thread"
  | "run_task"
  | "send_notification";

export interface Automation {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  triggerType: AutomationTriggerType;
  triggerConfig: Record<string, unknown>;
  actionType: AutomationActionType;
  actionConfig: Record<string, unknown>;
  enabled: boolean;
  nextRunAt: Date | null;
  lastRunAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
