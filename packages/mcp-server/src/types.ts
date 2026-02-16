export interface FennecContext {
  workspaceId: string;
  projectId?: string;
  threadId?: string;
  apiUrl: string;
  token: string;
}

export interface TaskInput {
  title: string;
  description?: string;
  acceptanceCriteria?: string;
  priority?: "low" | "medium" | "high" | "critical";
  dependencies?: string[];
  sprintId?: string;
  type?: string;
}

export interface TaskUpdate {
  status?: string;
  priority?: string;
  sprintId?: string;
  output?: string;
  title?: string;
  description?: string;
}
