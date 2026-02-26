import { useCallback } from "react";
import { api } from "../lib/api.js";
import type { AgentHandle, DaemonEvent, Idea, Proposal, Task } from "../lib/types.js";
import { useDaemonEvents } from "./use-daemon-events.js";
import { usePolling } from "./use-polling.js";

/** Fetch tasks with automatic polling + WebSocket-triggered refresh on task events. */
export function useTasks(params?: { projectId?: string; status?: string }) {
  const { data, error, loading, refetch } = usePolling(
    () => api.tasks.list(params),
    5000,
  );

  const handleEvent = useCallback(
    (event: DaemonEvent) => {
      if (
        event.event === "task:created" ||
        event.event === "task:updated" ||
        event.event === "task:status_changed" ||
        event.event === "task.created" ||
        event.event === "task.updated" ||
        event.event === "task.status_changed"
      ) {
        void refetch();
      }
    },
    [refetch],
  );
  useDaemonEvents(handleEvent);

  return { tasks: data as Task[] | null, error, loading, refetch };
}

/** Fetch active agents with polling. */
export function useAgents() {
  const { data, error, loading, refetch } = usePolling(
    () => api.agents.list(),
    5000,
  );

  return { agents: data as AgentHandle[] | null, error, loading, refetch };
}

/** Fetch ideas with polling. */
export function useIdeas(params?: { projectId?: string; status?: string }) {
  const { data, error, loading, refetch } = usePolling(
    () => api.ideas.list(params),
    10_000,
  );

  return { ideas: data as Idea[] | null, error, loading, refetch };
}

/** Fetch proposals with polling. */
export function useProposals(params?: { projectId?: string; ideaId?: string; status?: string }) {
  const { data, error, loading, refetch } = usePolling(
    () => api.proposals.list(params),
    10_000,
  );

  return { proposals: data as Proposal[] | null, error, loading, refetch };
}

/** Subscribe to daemon WebSocket event stream. */
export function useEventStream(onEvent?: (event: DaemonEvent) => void) {
  return useDaemonEvents(onEvent);
}
