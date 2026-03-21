import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  FeedbackPipeline,
  type EventBusLike,
  type TaskCreatorLike,
  type RawFeedback,
} from "../feedback-pipeline.js";
import type { FeedbackItem, FeedbackStore } from "../../stores/feedback-store.js";

// ── Mock helpers ─────────────────────────────────────────

function makeFeedbackStore(): FeedbackStore {
  const items = new Map<string, FeedbackItem>();
  let counter = 0;

  return {
    create: vi.fn(async (data) => {
      const id = `fb-${++counter}`;
      const now = new Date().toISOString();
      const item: FeedbackItem = {
        id,
        projectId: data.projectId,
        source: data.source,
        category: data.category,
        status: data.status,
        content: data.content,
        title: data.title,
        priority: data.priority,
        confidence: data.confidence,
        metadata: data.metadata ?? {},
        taskId: data.taskId ?? null,
        createdAt: now,
        updatedAt: now,
      };
      items.set(id, item);
      return item;
    }),
    get: vi.fn(async (id: string) => items.get(id) ?? null),
    update: vi.fn(async (id: string, data) => {
      const existing = items.get(id);
      if (!existing) return null;
      const updated = { ...existing, ...data, updatedAt: new Date().toISOString() };
      items.set(id, updated);
      return updated;
    }),
    list: vi.fn(async () => Array.from(items.values())),
    delete: vi.fn(async (id: string) => items.delete(id)),
  };
}

function makeEventBus(): EventBusLike {
  return {
    on: vi.fn(),
    emit: vi.fn(async () => {}),
  };
}

function makeTaskCreator(): TaskCreatorLike {
  let counter = 0;
  return {
    createTask: vi.fn(async () => ({ id: `task-${++counter}` })),
  };
}

function makeRawFeedback(overrides?: Partial<RawFeedback>): RawFeedback {
  return {
    projectId: "proj-1",
    source: "api",
    content: "Something is broken and it crashed",
    ...overrides,
  };
}

// ── Tests ────────────────────────────────────────────────

describe("FeedbackPipeline", () => {
  let store: FeedbackStore;
  let eventBus: EventBusLike;
  let taskCreator: TaskCreatorLike;
  let pipeline: FeedbackPipeline;

  beforeEach(() => {
    store = makeFeedbackStore();
    eventBus = makeEventBus();
    taskCreator = makeTaskCreator();
    pipeline = new FeedbackPipeline({
      feedbackStore: store,
      eventBus,
      taskCreator,
    });
  });

  // ── Classification ───────────────────────────────────

  describe("classifyFeedback", () => {
    it("classifies bug reports by keywords", () => {
      const result = pipeline.classifyFeedback("The app crashed with an error");
      expect(result.category).toBe("bug");
      expect(result.matchedKeywords).toContain("crash");
      expect(result.matchedKeywords).toContain("error");
      expect(result.confidence).toBeGreaterThan(0);
    });

    it("classifies feature requests by keywords", () => {
      const result = pipeline.classifyFeedback("I wish you could add dark mode support");
      expect(result.category).toBe("feature");
      expect(result.matchedKeywords).toContain("wish");
      expect(result.matchedKeywords).toContain("add");
      expect(result.matchedKeywords).toContain("support");
    });

    it("classifies improvement suggestions by keywords", () => {
      const result = pipeline.classifyFeedback("The dashboard is slow, please optimize it");
      expect(result.category).toBe("improvement");
      expect(result.matchedKeywords).toContain("slow");
      expect(result.matchedKeywords).toContain("optimize");
    });

    it("classifies questions by keywords", () => {
      const result = pipeline.classifyFeedback("How do I configure the settings?");
      expect(result.category).toBe("question");
      expect(result.matchedKeywords).toContain("how");
    });

    it("classifies noise when no keywords match", () => {
      const result = pipeline.classifyFeedback("lorem ipsum dolor sit amet");
      expect(result.category).toBe("noise");
      expect(result.confidence).toBeLessThan(0.5);
      expect(result.matchedKeywords).toHaveLength(0);
    });

    it("uses highest keyword count to pick category", () => {
      // "broken" = bug, "add" = feature — but broken+crash = 2 bug words
      const result = pipeline.classifyFeedback("It is broken, crashed, and someone wanted to add a feature");
      expect(result.category).toBe("bug");
    });
  });

  // ── Priority assignment ──────────────────────────────

  describe("priority assignment", () => {
    it("assigns high priority to confident bug reports", () => {
      const result = pipeline.classifyFeedback("broken crash error bug fail");
      expect(result.suggestedPriority).toBe("high");
    });

    it("assigns medium priority to less confident bugs", () => {
      const result = pipeline.classifyFeedback("there was a crash");
      expect(result.suggestedPriority).toBe("medium");
    });

    it("assigns low priority to noise", () => {
      const result = pipeline.classifyFeedback("hello world");
      expect(result.suggestedPriority).toBe("low");
    });
  });

  // ── Ingestion ────────────────────────────────────────

  describe("ingest", () => {
    it("stores feedback and returns classification", async () => {
      const result = await pipeline.ingest(makeRawFeedback());
      expect(result.item).toBeDefined();
      expect(result.item.id).toBeTruthy();
      expect(result.classification.category).toBe("bug");
      expect(store.create).toHaveBeenCalledOnce();
    });

    it("emits feedback.ingested event", async () => {
      await pipeline.ingest(makeRawFeedback());
      expect(eventBus.emit).toHaveBeenCalledWith(
        "feedback.ingested",
        expect.objectContaining({
          category: "bug",
          projectId: "proj-1",
        }),
      );
    });

    it("generates a title from content when not provided", async () => {
      const result = await pipeline.ingest(makeRawFeedback({ title: undefined }));
      expect(result.item.title).toBeTruthy();
      expect(result.item.title.length).toBeGreaterThan(0);
    });
  });

  // ── Task creation threshold ──────────────────────────

  describe("ingestAndCreateTask", () => {
    it("creates task when confidence exceeds threshold", async () => {
      const feedback = makeRawFeedback({ content: "broken crash error bug fail exception wrong" });
      const result = await pipeline.ingestAndCreateTask(feedback, 0.3);
      expect(result.taskId).toBeTruthy();
      expect(taskCreator.createTask).toHaveBeenCalledOnce();
      expect(eventBus.emit).toHaveBeenCalledWith(
        "feedback.task_created",
        expect.objectContaining({ taskId: result.taskId }),
      );
    });

    it("does not create task when confidence is below threshold", async () => {
      const feedback = makeRawFeedback({ content: "there was a crash" });
      const result = await pipeline.ingestAndCreateTask(feedback, 0.99);
      expect(result.taskId).toBeNull();
      expect(taskCreator.createTask).not.toHaveBeenCalled();
    });

    it("does not create task for noise category", async () => {
      const feedback = makeRawFeedback({ content: "lorem ipsum" });
      const result = await pipeline.ingestAndCreateTask(feedback, 0);
      expect(result.taskId).toBeNull();
    });

    it("does not create task for question category", async () => {
      const feedback = makeRawFeedback({ content: "how do I? what is this? why does it?" });
      const result = await pipeline.ingestAndCreateTask(feedback, 0);
      expect(result.taskId).toBeNull();
    });

    it("updates feedback status to accepted when task is created", async () => {
      const feedback = makeRawFeedback({ content: "broken crash error bug fail exception wrong" });
      await pipeline.ingestAndCreateTask(feedback, 0.3);
      expect(store.update).toHaveBeenCalledWith(
        expect.stringMatching(/^fb-/),
        expect.objectContaining({ status: "accepted" }),
      );
    });
  });
});
