/**
 * FeedbackPipeline — ingests, classifies, and routes user feedback.
 *
 * Uses keyword heuristics to classify feedback into categories (bug, feature,
 * improvement, question, noise) and assigns priority. Can optionally auto-create
 * tasks when classification confidence exceeds a threshold.
 */

import type {
  FeedbackCategory,
  FeedbackItem,
  FeedbackSource,
  FeedbackStore,
} from "../stores/feedback-store.js";

// ── Lightweight dependency interfaces ────────────────────

export interface EventBusLike {
  on(event: string, handler: (data: Record<string, unknown>) => void): void;
  emit(event: string, data: Record<string, unknown>): Promise<void>;
}

export interface TaskCreatorLike {
  createTask(data: {
    projectId: string;
    title: string;
    description: string;
    priority: "low" | "medium" | "high";
  }): Promise<{ id: string }>;
}

// ── Types ────────────────────────────────────────────────

export interface RawFeedback {
  projectId: string;
  source: FeedbackSource;
  content: string;
  title?: string;
  metadata?: Record<string, unknown>;
}

export interface ProcessedFeedback {
  item: FeedbackItem;
  classification: ClassificationResult;
}

export interface ClassificationResult {
  category: FeedbackCategory;
  confidence: number;
  matchedKeywords: string[];
  suggestedPriority: "low" | "medium" | "high";
}

export interface FeedbackPipelineDeps {
  feedbackStore: FeedbackStore;
  eventBus?: EventBusLike;
  taskCreator?: TaskCreatorLike;
}

// ── Keyword dictionaries ─────────────────────────────────

const BUG_WORDS = ["broken", "crash", "error", "bug", "fail", "exception", "404", "500", "wrong", "incorrect"];
const FEATURE_WORDS = ["add", "request", "wish", "want", "need", "new feature", "support", "implement"];
const IMPROVEMENT_WORDS = ["slow", "better", "optimize", "improve", "performance", "faster", "enhance", "refactor"];
const QUESTION_WORDS = ["how", "what", "why", "where", "when", "can i", "is it possible", "?"];

// ── FeedbackPipeline ─────────────────────────────────────

export class FeedbackPipeline {
  private readonly store: FeedbackStore;
  private readonly eventBus: EventBusLike | undefined;
  private readonly taskCreator: TaskCreatorLike | undefined;

  constructor(deps: FeedbackPipelineDeps) {
    this.store = deps.feedbackStore;
    this.eventBus = deps.eventBus;
    this.taskCreator = deps.taskCreator;
  }

  /**
   * Classify raw feedback content using keyword heuristics.
   *
   * Returns the best-matching category, a confidence score (0-1),
   * the keywords that matched, and a suggested priority.
   */
  classifyFeedback(content: string, _id?: string): ClassificationResult {
    const lower = content.toLowerCase();

    const scores: Array<{ category: FeedbackCategory; hits: string[] }> = [
      { category: "bug", hits: BUG_WORDS.filter((w) => lower.includes(w)) },
      { category: "feature", hits: FEATURE_WORDS.filter((w) => lower.includes(w)) },
      { category: "improvement", hits: IMPROVEMENT_WORDS.filter((w) => lower.includes(w)) },
      { category: "question", hits: QUESTION_WORDS.filter((w) => lower.includes(w)) },
    ];

    // Sort by number of matched keywords, descending
    scores.sort((a, b) => b.hits.length - a.hits.length);

    const best = scores[0]!;
    if (best.hits.length === 0) {
      return {
        category: "noise",
        confidence: 0.1,
        matchedKeywords: [],
        suggestedPriority: "low",
      };
    }

    // Confidence: ratio of matched keywords to the category's total keywords
    const categorySize = getCategorySize(best.category);
    const confidence = Math.min(best.hits.length / Math.max(categorySize * 0.5, 1), 1);

    // Priority: bugs are higher by default, features medium, rest low
    const suggestedPriority = derivePriority(best.category, confidence);

    return {
      category: best.category,
      confidence,
      matchedKeywords: best.hits,
      suggestedPriority,
    };
  }

  /**
   * Ingest raw feedback: classify, persist, emit event.
   */
  async ingest(feedback: RawFeedback): Promise<ProcessedFeedback> {
    const classification = this.classifyFeedback(feedback.content);

    const item = await this.store.create({
      projectId: feedback.projectId,
      source: feedback.source,
      category: classification.category,
      status: "new",
      content: feedback.content,
      title: feedback.title ?? summarize(feedback.content),
      priority: classification.suggestedPriority,
      confidence: classification.confidence,
      metadata: {
        ...feedback.metadata,
        matchedKeywords: classification.matchedKeywords,
      },
    });

    await this.eventBus?.emit("feedback.ingested", {
      feedbackId: item.id,
      category: classification.category,
      confidence: classification.confidence,
      projectId: feedback.projectId,
    });

    return { item, classification };
  }

  /**
   * Ingest feedback and auto-create a task if confidence exceeds the threshold.
   */
  async ingestAndCreateTask(
    feedback: RawFeedback,
    autoApproveThreshold = 0.7,
  ): Promise<{ processed: ProcessedFeedback; taskId: string | null }> {
    const processed = await this.ingest(feedback);
    let taskId: string | null = null;

    if (
      processed.classification.confidence >= autoApproveThreshold &&
      processed.classification.category !== "noise" &&
      processed.classification.category !== "question" &&
      this.taskCreator
    ) {
      const task = await this.taskCreator.createTask({
        projectId: feedback.projectId,
        title: processed.item.title,
        description: processed.item.content,
        priority: processed.classification.suggestedPriority,
      });
      taskId = task.id;

      await this.store.update(processed.item.id, {
        status: "accepted",
        taskId,
      });

      await this.eventBus?.emit("feedback.task_created", {
        feedbackId: processed.item.id,
        taskId,
        projectId: feedback.projectId,
      });
    }

    return { processed, taskId };
  }
}

// ── Helpers ──────────────────────────────────────────────

function getCategorySize(category: FeedbackCategory): number {
  switch (category) {
    case "bug": return BUG_WORDS.length;
    case "feature": return FEATURE_WORDS.length;
    case "improvement": return IMPROVEMENT_WORDS.length;
    case "question": return QUESTION_WORDS.length;
    default: return 1;
  }
}

function derivePriority(
  category: FeedbackCategory,
  confidence: number,
): "low" | "medium" | "high" {
  if (category === "bug" && confidence >= 0.5) return "high";
  if (category === "bug") return "medium";
  if (category === "feature" && confidence >= 0.7) return "medium";
  if (category === "improvement" && confidence >= 0.7) return "medium";
  return "low";
}

function summarize(content: string): string {
  const firstLine = content.split("\n")[0] ?? content;
  if (firstLine.length <= 80) return firstLine;
  return firstLine.slice(0, 77) + "...";
}
