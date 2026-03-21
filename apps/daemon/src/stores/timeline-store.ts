// TODO: Replace with DrizzleTimelineStore when schema is added
import type { TimelineStore, TimelineEvent } from "../services/timeline-service.js";

export class InMemoryTimelineStore implements TimelineStore {
  private events: TimelineEvent[] = [];

  async insert(event: TimelineEvent): Promise<void> {
    this.events.push(event);
    // Keep store manageable — trim older events
    if (this.events.length > 50_000) {
      this.events = this.events.slice(-25_000);
    }
  }

  async getBySession(
    sessionId: string,
    limit = 100,
    offset = 0,
  ): Promise<TimelineEvent[]> {
    return this.events
      .filter((e) => e.sessionId === sessionId)
      .slice(offset, offset + limit);
  }

  async getByProject(
    projectId: string,
    since?: Date,
    limit = 100,
  ): Promise<TimelineEvent[]> {
    return this.events
      .filter(
        (e) =>
          e.projectId === projectId &&
          (!since || e.timestamp >= since),
      )
      .slice(-limit);
  }

  async getStats(sessionId: string): Promise<{
    totalTools: number;
    avgDuration: number;
    errorRate: number;
  }> {
    const sessionEvents = this.events.filter((e) => e.sessionId === sessionId);
    const toolEnds = sessionEvents.filter((e) => e.kind === "tool_end");
    const errors = toolEnds.filter((e) => e.status === "failure");
    const durations = toolEnds
      .filter((e) => e.durationMs != null)
      .map((e) => e.durationMs!);

    return {
      totalTools: toolEnds.length,
      avgDuration:
        durations.length > 0
          ? durations.reduce((a, b) => a + b, 0) / durations.length
          : 0,
      errorRate:
        toolEnds.length > 0 ? errors.length / toolEnds.length : 0,
    };
  }
}

export type { TimelineStore, TimelineEvent };
