export interface CostSummary {
  total_usd: number;
  worker_usd: number;
  brain_usd: number;
  task_count: number;
  input_tokens?: number;
  output_tokens?: number;
}

export type CostPeriod = "7d" | "30d" | "90d" | "all";
export type CostGroupBy = "day" | "week" | "month";

export interface CostTimeSeriesPoint {
  date: string; // YYYY-MM-DD
  worker_usd: number;
  brain_usd: number;
  total_usd: number;
}

export interface TaskCost {
  taskId: string;
  taskTitle: string;
  cost_usd: number;
  model: string;
}

export interface WorkspaceCostData {
  summary: CostSummary;
  budgetLimit: number;
  timeSeries: CostTimeSeriesPoint[];
  taskCosts: TaskCost[];
}

export interface WorkspaceCostSummary {
  total_usd: number;
  input_tokens: number;
  output_tokens: number;
  event_count: number;
}

export interface CostByModelEntry {
  model: string;
  total_usd: number;
  input_tokens: number;
  output_tokens: number;
  event_count: number;
}

export interface CostTimeSeriesEntry {
  period: string;
  total_usd: number;
  input_tokens: number;
  output_tokens: number;
  event_count: number;
}

export interface ThreadCostSummary {
  total_usd: number;
  input_tokens: number;
  output_tokens: number;
  event_count: number;
}
