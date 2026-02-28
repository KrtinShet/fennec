import type { EventBus } from "@fennec/core";
import type { ObservabilityStoreInterface } from "../stores/observability-store.js";

export interface ObservabilityServiceDeps {
  eventBus: EventBus;
  store: ObservabilityStoreInterface;
}

export class ObservabilityService {
  private currentStages = new Map<string, { stage: string; attempt: number; enteredAt: Date }>();

  constructor(private deps: ObservabilityServiceDeps) {}

  async start(): Promise<void> {
    // Close any open stages from previous daemon runs
    await this.deps.store.closeOpenStages();

    // Listen for stage transitions
    this.deps.eventBus.on("task.executing", (data) => {
      void this.handleStageTransition(data.taskId, data.stage, data.attempt ?? 1);
    });
  }

  private async handleStageTransition(taskId: string, newStage: string, attempt: number): Promise<void> {
    const now = new Date();
    const key = `${taskId}:${attempt}`;
    const current = this.currentStages.get(key);

    // Close the previous stage
    if (current) {
      await this.deps.store.completeStageExit(taskId, current.attempt, current.stage, now);
    }

    // Record the new stage entry
    await this.deps.store.recordStageEntry(taskId, attempt, newStage, now);
    this.currentStages.set(key, { stage: newStage, attempt, enteredAt: now });

    // Clean up completed/failed stages from memory
    if (newStage === "completed" || newStage === "failed") {
      this.currentStages.delete(key);
    }
  }
}
