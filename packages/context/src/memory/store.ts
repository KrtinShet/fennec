import type { AgentMemory, NewAgentMemory } from "./types.js";

/**
 * Interface for persisting agent memories.
 * The actual implementation will live in the daemon with Drizzle,
 * but this interface allows the context engine to be DB-agnostic.
 */
export interface MemoryStore {
  create(memory: NewAgentMemory): Promise<AgentMemory>;
  getByProject(projectId: string): Promise<AgentMemory[]>;
  getById(id: string): Promise<AgentMemory | undefined>;
  incrementHitCount(id: string): Promise<void>;
  supersede(oldId: string, newId: string): Promise<void>;
  findSimilar(projectId: string, content: string): Promise<AgentMemory[]>;
}

/**
 * In-memory implementation of MemoryStore for testing.
 */
export function createInMemoryMemoryStore(): MemoryStore {
  const memories = new Map<string, AgentMemory>();
  let counter = 0;

  return {
    async create(input: NewAgentMemory): Promise<AgentMemory> {
      counter++;
      const id = `mem-${String(counter).padStart(4, "0")}`;
      const now = new Date();
      const memory: AgentMemory = {
        id,
        projectId: input.projectId,
        category: input.category,
        content: input.content,
        confidence: input.confidence,
        hitCount: 0,
        source: input.source,
        createdAt: now,
        updatedAt: now,
      };
      memories.set(id, memory);
      return memory;
    },

    async getByProject(projectId: string): Promise<AgentMemory[]> {
      return [...memories.values()]
        .filter((m) => m.projectId === projectId && !m.supersededBy)
        .sort((a, b) => b.hitCount - a.hitCount);
    },

    async getById(id: string): Promise<AgentMemory | undefined> {
      return memories.get(id);
    },

    async incrementHitCount(id: string): Promise<void> {
      const mem = memories.get(id);
      if (mem) {
        mem.hitCount++;
        mem.updatedAt = new Date();
      }
    },

    async supersede(oldId: string, newId: string): Promise<void> {
      const mem = memories.get(oldId);
      if (mem) {
        mem.supersededBy = newId;
        mem.updatedAt = new Date();
      }
    },

    async findSimilar(projectId: string, content: string): Promise<AgentMemory[]> {
      // Simple substring matching for the in-memory store.
      // A real implementation would use embeddings or fuzzy matching.
      const lower = content.toLowerCase();
      return [...memories.values()].filter(
        (m) =>
          m.projectId === projectId &&
          !m.supersededBy &&
          (m.content.toLowerCase().includes(lower) ||
            lower.includes(m.content.toLowerCase())),
      );
    },
  };
}
