// ─── Brain Agent Types ──────────────────────────────────────────────────────

export type TaskProposalStatus = "proposed" | "approved" | "dismissed";

export interface TaskProposal {
  /** Temporary ID for dependency references within a decomposition batch. */
  id: string;
  title: string;
  description: string;
  dependencies: string[];
  acceptanceCriteria: string[];
  estimatedCost: number;
  suggestedModel: string;
  status: TaskProposalStatus;
}

export interface MissionDecompositionResult {
  missionId: string;
  threadId: string;
  proposals: TaskProposal[];
  createdAt: string;
}

export interface TaskReviewResult {
  taskId: string;
  passed: boolean;
  feedback: string;
  criteriaResults: Array<{
    criterion: string;
    met: boolean;
    notes: string;
  }>;
}
