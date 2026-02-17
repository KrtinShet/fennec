export interface SetupScript {
  id: string;
  repositoryId: string;
  content: string;
  lastRunAt: Date | null;
  lastExitCode: number | null;
  lastDurationMs: number | null;
  createdAt: Date;
  updatedAt: Date;
}
