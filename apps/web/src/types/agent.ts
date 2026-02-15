export interface AgentRun {
  taskId: string;
  agentName: string;
  model: string;
  progress: number;
  currentAction: string;
  elapsedMs: number;
  filesChanged: number;
}
