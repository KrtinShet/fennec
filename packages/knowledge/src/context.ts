import type { ProjectContext, KnowledgeEntry } from "@fennec/core";
import type { SemanticSearch } from "./search.js";
import type postgres from "postgres";

export interface ContextCompilerConfig {
  /** Max recent decisions to include. */
  maxDecisions?: number;
  /** Max related history entries to include. */
  maxHistory?: number;
}

/**
 * Compiles relevant context for an agent session by combining
 * project metadata, recent decisions, and semantically related history.
 */
export class ContextCompiler {
  private readonly search: SemanticSearch;
  private readonly sql: postgres.Sql;
  private readonly maxDecisions: number;
  private readonly maxHistory: number;

  constructor(
    search: SemanticSearch,
    sql: postgres.Sql,
    config?: ContextCompilerConfig,
  ) {
    this.search = search;
    this.sql = sql;
    this.maxDecisions = config?.maxDecisions ?? 5;
    this.maxHistory = config?.maxHistory ?? 10;
  }

  async getContext(sessionId: string): Promise<ProjectContext> {
    // Look up session -> task -> project
    const session = await this.getSessionInfo(sessionId);

    const [recentDecisions, relatedHistory, activeAgents] = await Promise.all([
      this.getRecentDecisions(session.projectId),
      this.getRelatedHistory(session.projectId, session.taskDescription),
      this.getActiveAgents(session.projectId),
    ]);

    return {
      project: {
        id: session.projectId,
        name: session.projectName,
        description: session.projectDescription,
      },
      recentDecisions,
      relatedHistory,
      activeAgents,
    };
  }

  private async getSessionInfo(sessionId: string): Promise<{
    projectId: string;
    projectName: string;
    projectDescription: string;
    taskDescription: string;
  }> {
    // Query the daemon's session/task/project tables
    // Falls back to minimal info if tables don't exist yet
    try {
      const rows = await this.sql<
        {
          projectId: string;
          projectName: string;
          projectDescription: string;
          taskDescription: string;
        }[]
      >`
        SELECT
          p.id AS "projectId",
          p.name AS "projectName",
          COALESCE(p.description, '') AS "projectDescription",
          COALESCE(t.description, '') AS "taskDescription"
        FROM sessions s
        JOIN tasks t ON t.id = s.task_id
        JOIN projects p ON p.id = t.project_id
        WHERE s.id = ${sessionId}
        LIMIT 1
      `;

      if (rows.length > 0) return rows[0]!;
    } catch {
      // Tables may not exist yet during early setup
    }

    return {
      projectId: "unknown",
      projectName: "Unknown Project",
      projectDescription: "",
      taskDescription: "",
    };
  }

  private async getRecentDecisions(
    projectId: string,
  ): Promise<KnowledgeEntry[]> {
    const results = await this.search.search("recent decisions and choices", {
      projectId,
      type: "decision",
      limit: this.maxDecisions,
    });
    return results.map((r) => r.entry);
  }

  private async getRelatedHistory(
    projectId: string,
    taskDescription: string,
  ): Promise<KnowledgeEntry[]> {
    if (!taskDescription) return [];

    const results = await this.search.search(taskDescription, {
      projectId,
      limit: this.maxHistory,
    });
    return results.map((r) => r.entry);
  }

  private async getActiveAgents(
    projectId: string,
  ): Promise<ProjectContext["activeAgents"]> {
    try {
      const rows = await this.sql<
        { sessionId: string; taskId: string; status: string }[]
      >`
        SELECT
          s.id AS "sessionId",
          s.task_id AS "taskId",
          s.status
        FROM sessions s
        JOIN tasks t ON t.id = s.task_id
        WHERE t.project_id = ${projectId}
          AND s.status IN ('active', 'idle')
      `;

      return rows.map((r) => ({
        sessionId: r.sessionId,
        taskId: r.taskId,
        status: r.status as "active" | "idle",
      }));
    } catch {
      return [];
    }
  }
}
