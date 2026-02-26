import type { AgentHandle } from "../lib/types.js";
import { useAgents } from "./useDaemon.js";

export function useAgentForTask(taskId: string | undefined): AgentHandle | null {
  const { agents } = useAgents();
  if (!taskId || !agents) return null;
  return agents.find((a) => a.taskId === taskId) ?? null;
}
