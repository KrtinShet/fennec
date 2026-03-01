import type {
  AgentHandle,
  AgentSession,
  PRHandle,
  ReviewComment,
  Notification,
  KnowledgeEntry,
} from "./types.js";

// --- Event map: every event name → its payload type ---

export interface ExecutionResultPayload {
  taskId: string;
  status: "completed" | "failed";
  prUrl?: string;
  filesChanged: string[];
  cost: { inputTokens: number; outputTokens: number; totalUsd: number };
  duration: number;
  error?: string;
}

export interface EventMap {
  "task.created": { taskId: string; projectId: string };
  "task.assigned": { taskId: string; agentSessionId: string };
  "task.status_changed": { taskId: string; from: string; to: string };
  "task.executing": { taskId: string; stage: string; attempt?: number };
  "task.completed": ExecutionResultPayload;
  "task.failed": ExecutionResultPayload;
  "task.retrying": { taskId: string; attempt: number; previousError: string };
  "agent.spawned": { session: AgentSession; handle: AgentHandle };
  "agent.completed": { handle: AgentHandle; taskId: string };
  "agent.stuck": { handle: AgentHandle; taskId: string; reason: string };
  "agent.message": { handle: AgentHandle; message: string };
  "ci.failed": { pr: PRHandle; jobId: string; logs?: string };
  "ci.passed": { pr: PRHandle };
  "review.commented": { pr: PRHandle; comments: ReviewComment[] };
  "pr.created": { pr: PRHandle; taskId: string };
  "pr.merged": { pr: PRHandle; taskId: string };
  "knowledge.indexed": { entry: KnowledgeEntry };
  "notification.send": { notification: Notification };
  "notification.created": { id: number; type: string; title: string };
  "idea.created": { ideaId: string; projectId: string; title: string };
  "idea.status_changed": { ideaId: string; oldStatus: string; newStatus: string; title?: string };
  "proposal.created": { proposalId: string; projectId: string; title: string; ideaId?: string };
  "proposal.submitted": { proposalId: string; title: string };
  "proposal.approved": { proposalId: string; title: string };
  "proposal.rejected": { proposalId: string; title: string; reason: string };
  "decomposition.completed": { projectId: string; planId: string; taskCount: number };
}

export type EventName = keyof EventMap;
export type EventHandler<E extends EventName> = (data: EventMap[E]) => void | Promise<void>;
export type WildcardHandler = (event: EventName, data: EventMap[EventName]) => void | Promise<void>;

export class EventBus {
  private handlers = new Map<EventName, Set<EventHandler<EventName>>>();
  private wildcardHandlers = new Set<WildcardHandler>();

  on<E extends EventName>(event: E, handler: EventHandler<E>): void;
  on(event: "*", handler: WildcardHandler): void;
  on(event: EventName | "*", handler: EventHandler<EventName> | WildcardHandler): void {
    if (event === "*") {
      this.wildcardHandlers.add(handler as WildcardHandler);
      return;
    }
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler as EventHandler<EventName>);
  }

  off<E extends EventName>(event: E, handler: EventHandler<E>): void;
  off(event: "*", handler: WildcardHandler): void;
  off(event: EventName | "*", handler: EventHandler<EventName> | WildcardHandler): void {
    if (event === "*") {
      this.wildcardHandlers.delete(handler as WildcardHandler);
      return;
    }
    this.handlers.get(event)?.delete(handler as EventHandler<EventName>);
  }

  once<E extends EventName>(event: E, handler: EventHandler<E>): void {
    const wrapper = ((data: EventMap[E]) => {
      this.off(event, wrapper);
      return handler(data);
    }) as EventHandler<E>;
    this.on(event, wrapper);
  }

  async emit<E extends EventName>(event: E, data: EventMap[E]): Promise<void> {
    const handlers = this.handlers.get(event);
    const settled: Promise<void>[] = [];

    if (handlers) {
      for (const handler of handlers) {
        settled.push(
          (async () => {
            try {
              await handler(data);
            } catch (_err) {
              // Error isolation: one handler failing does not crash others.
            }
          })(),
        );
      }
    }

    for (const handler of this.wildcardHandlers) {
      settled.push(
        (async () => {
          try {
            await handler(event, data);
          } catch (_err) {
            // Error isolation.
          }
        })(),
      );
    }

    await Promise.all(settled);
  }
}
