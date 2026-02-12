export interface CostSummary {
  total_usd: number;
  worker_usd: number;
  brain_usd: number;
  task_count: number;
}

export type CostPeriod = "7d" | "30d" | "90d" | "all";
