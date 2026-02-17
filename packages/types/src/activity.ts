export interface ActivityEvent {
  id: string;
  type: string;
  actor: string;
  description: string;
  workspaceId: string;
  projectId: string;
  data: unknown;
  createdAt: Date;
}
