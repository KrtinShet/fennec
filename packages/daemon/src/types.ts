/**
 * Internal state tracked for each active agent process.
 */
export type ActiveProcessState = {
  agent: "claudeCode";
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
