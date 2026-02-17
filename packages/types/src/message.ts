export type MessageRole = "user" | "assistant" | "system";

export type MessageSource = "web" | "cloud" | "local" | "system";

export interface Message {
  id: string;
  threadId: string;
  role: MessageRole;
  content: string;
  metadata: Record<string, unknown> | null;
  source: MessageSource;
  agentSessionId: string | null;
  createdAt: Date;
}
