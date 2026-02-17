export interface MCPServer {
  id: string;
  repositoryId: string;
  name: string;
  command: string;
  args: string[];
  env: Record<string, string>;
  transport: string | null;
  createdAt: Date;
  updatedAt: Date;
}
