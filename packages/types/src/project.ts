export interface Project {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  repositoryUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}
