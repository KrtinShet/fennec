import type { TaskStatus } from "@/types/task";
import type { ActivityType } from "@/types/activity";

export interface TaskStatusChangeEvent {
  type: "task_status_change";
  taskId: string;
  from: TaskStatus;
  to: TaskStatus;
  timestamp: string;
}

export interface AgentOutputEvent {
  type: "agent_output";
  taskId: string;
  agentName: string;
  line: string;
  timestamp: string;
}

export interface CostUpdateEvent {
  type: "cost_update";
  workspaceId: string;
  amount: number;
  total: number;
  timestamp: string;
}

export interface ActivityEventPayload {
  type: "activity_event";
  activityType: ActivityType;
  title: string;
  description: string;
  timestamp: string;
}

export type RealtimeEventType =
  | "task_status_change"
  | "agent_output"
  | "cost_update"
  | "activity_event";

export type RealtimeEvent =
  | TaskStatusChangeEvent
  | AgentOutputEvent
  | CostUpdateEvent
  | ActivityEventPayload;
