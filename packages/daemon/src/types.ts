import type { AgentType } from "./adapter.types.js";
import type { AIAgent } from "./shared.js";

/**
 * Internal state tracked for each active agent process.
 */
export type ActiveProcessState = {
  agent: AIAgent;
  /** The adapter agent type used for this process */
  agentType: AgentType;
  threadId: string;
  threadChatId: string;
  token: string;
  processId: number | null;
  sessionId: string | null;
  startTime: number;
  stderr: string[];
  isWorking: boolean;
  isStopping: boolean;
  isCompleted: boolean;
  pollInterval: NodeJS.Timeout | null;
};
