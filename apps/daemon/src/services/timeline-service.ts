import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";

export type TimelineEventKind =
  | "tool_start"
  | "tool_end"
  | "prompt_submit"
  | "attention_change"
  | "error"
  | "session_start"
  | "session_end"
  | "file_read"
  | "file_write"
  | "command_run"
  | "search"
  | "thinking";

export interface TimelineEvent {
  id: string;
  sessionId: string;
  taskId: string;
  projectId: string;
  kind: TimelineEventKind;
  toolName?: string;
  toolInput?: string;
  status?: "pending" | "success" | "failure";
  durationMs?: number;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

export interface TimelineStore {
  insert(event: TimelineEvent): Promise<void>;
  getBySession(sessionId: string, limit?: number, offset?: number): Promise<TimelineEvent[]>;
  getByProject(projectId: string, since?: Date, limit?: number): Promise<TimelineEvent[]>;
  getStats(sessionId: string): Promise<{ totalTools: number; avgDuration: number; errorRate: number }>;
}

const MAX_BUFFER = 10_000;
const TRIM_TO = 5_000;
const MAX_TOOL_INPUT_LENGTH = 200;

export class TimelineService extends EventEmitter {
  private events: TimelineEvent[] = [];
  private pendingTools = new Map<string, TimelineEvent>();

  constructor(private store?: TimelineStore) {
    super();
  }

  async recordEvent(
    event: Omit<TimelineEvent, "id" | "timestamp">,
  ): Promise<TimelineEvent> {
    const fullEvent: TimelineEvent = {
      ...event,
      id: randomUUID(),
      timestamp: new Date(),
    };

    this.events.push(fullEvent);

    // Keep in-memory buffer manageable
    if (this.events.length > MAX_BUFFER) {
      this.events = this.events.slice(-TRIM_TO);
    }

    if (this.store) {
      await this.store.insert(fullEvent);
    }

    this.emit("timeline:event", fullEvent);
    return fullEvent;
  }

  async startTool(
    sessionId: string,
    taskId: string,
    projectId: string,
    toolName: string,
    toolUseId: string,
    input?: string,
  ): Promise<void> {
    const event = await this.recordEvent({
      sessionId,
      taskId,
      projectId,
      kind: "tool_start",
      toolName,
      toolInput: input ? input.slice(0, MAX_TOOL_INPUT_LENGTH) : undefined,
      status: "pending",
      metadata: { toolUseId },
    });
    this.pendingTools.set(toolUseId, event);
  }

  async endTool(toolUseId: string, status: "success" | "failure"): Promise<void> {
    const startEvent = this.pendingTools.get(toolUseId);
    if (!startEvent) return;

    const durationMs = Date.now() - startEvent.timestamp.getTime();
    await this.recordEvent({
      sessionId: startEvent.sessionId,
      taskId: startEvent.taskId,
      projectId: startEvent.projectId,
      kind: "tool_end",
      toolName: startEvent.toolName,
      status,
      durationMs,
      metadata: { toolUseId },
    });

    this.pendingTools.delete(toolUseId);
  }

  getTimeline(
    sessionId: string,
    options?: { limit?: number; offset?: number },
  ): TimelineEvent[] {
    const limit = options?.limit ?? 100;
    const offset = options?.offset ?? 0;
    return this.events
      .filter((e) => e.sessionId === sessionId)
      .slice(offset, offset + limit);
  }

  getProjectTimeline(
    projectId: string,
    options?: { limit?: number; since?: Date },
  ): TimelineEvent[] {
    const limit = options?.limit ?? 100;
    return this.events
      .filter(
        (e) =>
          e.projectId === projectId &&
          (!options?.since || e.timestamp >= options.since),
      )
      .slice(-limit);
  }

  getStats(sessionId: string): {
    totalTools: number;
    avgDuration: number;
    errorRate: number;
  } {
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
