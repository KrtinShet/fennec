/**
 * FeedbackPipeline — ingests, classifies, and routes user feedback.
 *
 * Uses keyword heuristics to classify feedback into categories (bug, feature,
 * improvement, question, noise) and assigns priority. Can optionally use an
 * LLM classifier for higher-quality classification. Can optionally auto-create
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

// ── LLM Classifier ──────────────────────────────────────

export interface LLMClassificationResult {
  category: "bug" | "feature" | "improvement" | "question" | "noise";
  priority: "low" | "medium" | "high";
  summary: string;
  actionItems: string[];
  suggestedTaskTitle?: string;
  confidence: number;
}

export interface LLMClassifier {
  classify(content: string): Promise<LLMClassificationResult>;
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
  llmSummary?: string;
  llmActionItems?: string[];
  suggestedTaskTitle?: string;
}

export interface FeedbackPipelineDeps {
  feedbackStore: FeedbackStore;
  eventBus?: EventBusLike;
  taskCreator?: TaskCreatorLike;
  llmClassifier?: LLMClassifier;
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
  private readonly llmClassifier: LLMClassifier | undefined;

  constructor(deps: FeedbackPipelineDeps) {
    this.store = deps.feedbackStore;
    this.eventBus = deps.eventBus;
    this.taskCreator = deps.taskCreator;
    this.llmClassifier = deps.llmClassifier;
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
   * Classify using LLM if available, falling back to keyword heuristics.
   */
  async classifyWithLLM(content: string): Promise<ClassificationResult> {
    if (!this.llmClassifier) {
      return this.classifyFeedback(content);
    }

    try {
      const llmResult = await this.llmClassifier.classify(content);
      return {
        category: llmResult.category,
        confidence: llmResult.confidence,
        matchedKeywords: [],
        suggestedPriority: llmResult.priority,
        llmSummary: llmResult.summary,
        llmActionItems: llmResult.actionItems,
        suggestedTaskTitle: llmResult.suggestedTaskTitle,
      };
    } catch {
      // Fall back to keyword heuristics if LLM fails
      return this.classifyFeedback(content);
    }
  }

  /**
   * Ingest raw feedback: classify, persist, emit event.
   */
  async ingest(feedback: RawFeedback): Promise<ProcessedFeedback> {
    const classification = await this.classifyWithLLM(feedback.content);

    const item = await this.store.create({
      projectId: feedback.projectId,
      source: feedback.source,
      category: classification.category,
      status: "new",
      content: feedback.content,
      title: classification.suggestedTaskTitle ?? feedback.title ?? summarize(feedback.content),
      priority: classification.suggestedPriority,
      confidence: classification.confidence,
      metadata: {
        ...feedback.metadata,
        matchedKeywords: classification.matchedKeywords,
        ...(classification.llmSummary ? { llmSummary: classification.llmSummary } : {}),
        ...(classification.llmActionItems ? { llmActionItems: classification.llmActionItems } : {}),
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

// ── Default LLM Classifier (fetch-based) ─────────────────

export function createFetchLLMClassifier(config: {
  apiKey: string;
  apiUrl?: string;
  model?: string;
}): LLMClassifier {
  const apiUrl = config.apiUrl ?? "https://api.anthropic.com/v1/messages";
  const model = config.model ?? "claude-sonnet-4-20250514";

  return {
    async classify(content: string): Promise<LLMClassificationResult> {
      const prompt = `Classify the following user feedback. Respond with ONLY a JSON object (no markdown, no code fences) in this exact format:
{
  "category": "bug" | "feature" | "improvement" | "question" | "noise",
  "priority": "low" | "medium" | "high",
  "summary": "one-line summary",
  "actionItems": ["action 1", "action 2"],
  "suggestedTaskTitle": "short task title or null",
  "confidence": 0.0 to 1.0
}

Feedback:
${content}`;

      const res = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": config.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          max_tokens: 512,
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (!res.ok) {
        throw new Error(`LLM API error: ${res.status} ${res.statusText}`);
      }

      const data = (await res.json()) as {
        content: Array<{ type: string; text: string }>;
      };
      const text = data.content[0]?.text ?? "";
      const parsed = JSON.parse(text) as LLMClassificationResult;

      // Validate and clamp confidence
      return {
        category: parsed.category ?? "noise",
        priority: parsed.priority ?? "low",
        summary: parsed.summary ?? "",
        actionItems: parsed.actionItems ?? [],
        suggestedTaskTitle: parsed.suggestedTaskTitle,
        confidence: Math.min(Math.max(parsed.confidence ?? 0.5, 0), 1),
      };
    },
  };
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
