export type ThreadStatus = "active" | "archived" | "deleted";

export interface Thread {
  id: string;
  workspaceId: string;
  projectId: string;
  name: string;
  status: ThreadStatus;
  createdAt: Date;
  updatedAt: Date;
}
