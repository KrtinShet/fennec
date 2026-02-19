/**
 * ConversationType matches the DB enum in packages/db/src/schema/conversation.ts (conversation_type).
 */
export type ConversationType =
  | "freeform"
  | "planning"
  | "debug"
  | "brainstorm"
  | "meeting_notes";

/**
 * ConversationStatus matches the DB enum in packages/db/src/schema/conversation.ts (conversation_status).
 */
export type ConversationStatus =
  | "active"
  | "awaiting_input"
  | "complete"
  | "archived";

export interface Conversation {
  id: string;
  workspaceId: string;
  projectId: string | null;
  title: string | null;
  type: ConversationType;
  status: ConversationStatus;
  messageCount: number;
  lastMessagePreview: string | null;
  agentType: string | null;
  agentModel: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConversationMessage {
  id: string;
  conversationId: string;
  role: "user" | "assistant" | "system";
  content: string;
  metadata: Record<string, unknown> | null;
  source: "web" | "cloud" | "local" | "system" | "telegram";
  agentSessionId: string | null;
  createdAt: Date;
}
