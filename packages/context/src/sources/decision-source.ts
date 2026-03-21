import type { ContextChunk, ContextSource, TaskContext } from "../types.js";
import { createChunk } from "./base.js";

/**
 * A decision record from the database.
 */
export interface DecisionRecord {
  id: string;
  projectId: string;
  title: string;
  rationale: string | null;
  context: string | null;
  createdAt: Date;
}

/**
 * Interface for querying decisions from the database.
 */
export interface DecisionStore {
  listByProject(projectId: string): Promise<DecisionRecord[]>;
}

/**
 * Decision source -- retrieves architectural decisions from the database.
 */
export function createDecisionSource(store: DecisionStore): ContextSource {
  return {
    name: "decisions",

    async gather(task: TaskContext): Promise<ContextChunk[]> {
      const decisions = await store.listByProject(task.projectId);
      if (decisions.length === 0) return [];

      const formatted = decisions
        .map((d, i) => {
          const parts = [`### D${String(i + 1).padStart(3, "0")}: ${d.title}`];
          if (d.rationale) parts.push(`**Rationale:** ${d.rationale}`);
          if (d.context) parts.push(`**Context:** ${d.context}`);
          parts.push(`**Date:** ${d.createdAt.toISOString().split("T")[0]}`);
          return parts.join("\n");
        })
        .join("\n\n");

      return [
        createChunk(
          "decisions",
          `# Architectural Decisions\n\n${formatted}`,
          { type: "decisions", count: decisions.length },
        ),
      ];
    },
  };
}
