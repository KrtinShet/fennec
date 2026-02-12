export type NotificationType =
  | "task_completed"
  | "task_failed"
  | "budget_alert"
  | "sprint_completed"
  | "agent_message";

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  description: string;
  timestamp: string;
  read: boolean;
}
