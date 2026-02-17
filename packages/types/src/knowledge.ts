export type ContentType = "markdown" | "text";

export interface KnowledgeDocument {
  id: string;
  workspaceId: string;
  projectId: string | null;
  title: string;
  content: string;
  contentType: ContentType;
  metadata: Record<string, unknown>;
  tokenCount: number;
  createdAt: Date;
  updatedAt: Date;
}
