export type SprintStatus = "planning" | "active" | "completed";

export interface Sprint {
  id: string;
  projectId: string;
  name: string;
  status: SprintStatus;
  startDate: Date | null;
  endDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
