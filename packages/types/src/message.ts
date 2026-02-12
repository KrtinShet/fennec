export type MessageRole = "user" | "assistant" | "system";

export interface Message {
  id: string;
  threadId: string;
  role: MessageRole;
  content: string;
  createdAt: Date;
}
