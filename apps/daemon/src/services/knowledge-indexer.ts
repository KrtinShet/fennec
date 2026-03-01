import type { EventBus } from "@fennec/core";
import type { KnowledgeEntry } from "@fennec/core";
import type { ContentIndexer } from "@fennec/knowledge";
import type { Logger } from "../logger.js";

export class KnowledgeIndexerService {
  constructor(
    private eventBus: EventBus,
    private indexer: ContentIndexer,
    private log: Logger,
  ) {}

  start(): void {
    // Index completed tasks
    this.eventBus.on("task.completed", (data) => {
      this.log.debug({ taskId: data.taskId, filesChanged: data.filesChanged.length, costUsd: data.cost.totalUsd }, "Indexing task completion");
      void this.indexTaskCompletion(data).catch((err: unknown) => {
        this.log.error({ err, taskId: data.taskId }, "Failed to index task completion");
      });
    });

    // Index PR creation
    this.eventBus.on("pr.created", (data) => {
      this.log.debug({ taskId: data.taskId, prId: data.pr.id, prUrl: data.pr.url }, "Indexing PR creation");
      void this.indexPRCreation(data).catch((err: unknown) => {
        this.log.error({ err, taskId: data.taskId }, "Failed to index PR creation");
      });
    });

    this.log.info("Knowledge indexer started — listening for task.completed and pr.created events");
  }

  async indexTaskCompletion(data: {
    taskId: string;
    status: string;
    prUrl?: string;
    filesChanged: string[];
    cost: { inputTokens: number; outputTokens: number; totalUsd: number };
    duration: number;
  }): Promise<void> {
    const entry: KnowledgeEntry = {
      id: `task-${data.taskId}`,
      type: "code_change",
      content: [
        `Task ${data.taskId} completed.`,
        data.filesChanged.length > 0
          ? `Files changed: ${data.filesChanged.join(", ")}`
          : "No files changed.",
        `Duration: ${Math.round(data.duration / 1000)}s.`,
        `Cost: $${data.cost.totalUsd.toFixed(4)} (${String(data.cost.inputTokens)} in / ${String(data.cost.outputTokens)} out tokens).`,
        data.prUrl ? `PR: ${data.prUrl}` : "",
      ]
        .filter(Boolean)
        .join(" "),
      metadata: {
        taskId: data.taskId,
        filesChanged: data.filesChanged,
        prUrl: data.prUrl,
        cost: data.cost,
        duration: data.duration,
      },
      projectId: "", // Will be enriched if we have task store access
    };

    await this.indexer.index(entry);
    this.log.debug({ entryId: entry.id }, "Indexed task completion");
  }

  async indexPRCreation(data: {
    pr: { id: number; url: string; owner: string; repo: string };
    taskId: string;
  }): Promise<void> {
    const entry: KnowledgeEntry = {
      id: `pr-${data.pr.owner}-${data.pr.repo}-${String(data.pr.id)}`,
      type: "code_change",
      content: `PR #${String(data.pr.id)} created for task ${data.taskId} in ${data.pr.owner}/${data.pr.repo}. URL: ${data.pr.url}`,
      metadata: {
        prId: data.pr.id,
        prUrl: data.pr.url,
        owner: data.pr.owner,
        repo: data.pr.repo,
        taskId: data.taskId,
      },
      projectId: "",
    };

    await this.indexer.index(entry);
    this.log.debug({ entryId: entry.id }, "Indexed PR creation");
  }

  async indexDecision(decision: {
    id: string;
    projectId: string;
    title: string;
    rationale: string | null;
    context: string | null;
  }): Promise<void> {
    this.log.debug({ decisionId: decision.id, projectId: decision.projectId, title: decision.title }, "Indexing decision");
    const parts = [decision.title];
    if (decision.rationale) parts.push(`Rationale: ${decision.rationale}`);
    if (decision.context) parts.push(`Context: ${decision.context}`);

    const entry: KnowledgeEntry = {
      id: `decision-${decision.id}`,
      type: "decision",
      content: parts.join(". "),
      metadata: {
        decisionId: decision.id,
        title: decision.title,
      },
      projectId: decision.projectId,
    };

    await this.indexer.index(entry);
    this.log.info({ entryId: entry.id, projectId: decision.projectId }, "Decision indexed into knowledge base");
  }
}
