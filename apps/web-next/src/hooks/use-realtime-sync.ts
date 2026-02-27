"use client";

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { DaemonEvent } from "@/lib/types";
import { useDaemonEvents } from "./use-daemon-events";

/**
 * Subscribes to daemon WebSocket events and auto-invalidates
 * relevant React Query caches so pages stay in sync.
 */
export function useRealtimeSync() {
  const queryClient = useQueryClient();

  const handleEvent = useCallback(
    (event: DaemonEvent) => {
      const { event: name } = event;

      // Task events → invalidate tasks + workflows
      if (name.startsWith("task.")) {
        void queryClient.invalidateQueries({ queryKey: ["tasks"] });
        void queryClient.invalidateQueries({ queryKey: ["workflows"] });
      }

      // Agent events → invalidate agents
      if (name.startsWith("agent.")) {
        void queryClient.invalidateQueries({ queryKey: ["agents"] });
      }

      // CI/PR events → invalidate events feed
      if (name.startsWith("ci.") || name.startsWith("pr.")) {
        void queryClient.invalidateQueries({ queryKey: ["events"] });
        void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      }

      // Cost events → invalidate costs
      if (name === "cost.recorded") {
        void queryClient.invalidateQueries({ queryKey: ["costs"] });
      }

      // Knowledge events → invalidate knowledge
      if (name.startsWith("knowledge.")) {
        void queryClient.invalidateQueries({ queryKey: ["knowledge"] });
      }

      // Idea/proposal events → invalidate those
      if (name.startsWith("idea.")) {
        void queryClient.invalidateQueries({ queryKey: ["ideas"] });
      }
      if (name.startsWith("proposal.")) {
        void queryClient.invalidateQueries({ queryKey: ["proposals"] });
      }
    },
    [queryClient],
  );

  return useDaemonEvents(handleEvent);
}
