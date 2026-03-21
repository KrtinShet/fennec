/**
 * Categories of durable agent memory.
 */
export type MemoryCategory =
  | "gotcha"
  | "convention"
  | "pattern"
  | "architecture"
  | "environment"
  | "preference";

/**
 * A durable piece of knowledge extracted from agent sessions.
 */
export interface AgentMemory {
  id: string;
  projectId: string;
  category: MemoryCategory;
  content: string;
  confidence: number;
  hitCount: number;
  source: string;
  createdAt: Date;
  updatedAt: Date;
  supersededBy?: string;
}

/**
 * Input for creating a new memory.
 */
export interface NewAgentMemory {
  projectId: string;
  category: MemoryCategory;
  content: string;
  confidence: number;
  source: string;
}

/**
 * Extracted memory from LLM analysis of a session.
 */
export interface ExtractedMemory {
  category: MemoryCategory;
  content: string;
  confidence: number;
}
