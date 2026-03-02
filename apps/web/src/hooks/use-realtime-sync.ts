"use client";

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { DaemonEvent } from "@/lib/types";
import { useDaemonEvents } from "./use-daemon-events";
import { useToast } from "./use-toast";

/**
 * Subscribes to daemon WebSocket events and auto-invalidates
 * relevant React Query caches so pages stay in sync.
 * Also shows toast notifications for important events.
 */
export function useRealtimeSync() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const handleEvent = useCallback(
    (event: DaemonEvent) => {
      const { event: name, data } = event;

      // Task events → invalidate tasks + workflows + observability
      if (name.startsWith("task.")) {
        void queryClient.invalidateQueries({ queryKey: ["tasks"] });
        void queryClient.invalidateQueries({ queryKey: ["workflows"] });
        void queryClient.invalidateQueries({ queryKey: ["observability", "dashboard"] });
      }

      // Agent events → invalidate agents + observability
      if (name.startsWith("agent.")) {
        void queryClient.invalidateQueries({ queryKey: ["agents"] });
        void queryClient.invalidateQueries({ queryKey: ["observability", "agentWorkload"] });
        void queryClient.invalidateQueries({ queryKey: ["observability", "dashboard"] });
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

      // Decompose events → invalidate tasks, task-groups, decisions
      if (name.startsWith("decompose.")) {
        void queryClient.invalidateQueries({ queryKey: ["tasks"] });
        void queryClient.invalidateQueries({ queryKey: ["task-groups"] });
        void queryClient.invalidateQueries({ queryKey: ["decisions"] });
      }

      // Idea/proposal events → invalidate those
      if (name.startsWith("idea.")) {
        void queryClient.invalidateQueries({ queryKey: ["ideas"] });
      }
      if (name.startsWith("proposal.")) {
        void queryClient.invalidateQueries({ queryKey: ["proposals"] });
      }

      // Presence events → invalidate presence queries
      if (name === "presence.updated") {
        void queryClient.invalidateQueries({ queryKey: ["presence"] });
      }
      if (name === "agent.spawned" || name === "agent.completed") {
        void queryClient.invalidateQueries({ queryKey: ["presence", "agents"] });
      }

      // Notification events → invalidate notification queries
      if (name === "notification.created") {
        void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      }

      // Toast notifications for important events
      if (name === "task.completed") {
        const taskId = typeof data["taskId"] === "string" ? data["taskId"].slice(0, 8) : "unknown";
        toast.success(`Task ${taskId} completed`);
      } else if (name === "task.failed") {
        const taskId = typeof data["taskId"] === "string" ? data["taskId"].slice(0, 8) : "unknown";
        toast.error(`Task ${taskId} failed`);
      } else if (name === "agent.stuck") {
        const sessionId = typeof data["sessionId"] === "string"
          ? data["sessionId"].slice(0, 8)
          : typeof data["handle"] === "object" && data["handle"] !== null && "sessionId" in data["handle"]
            ? String((data["handle"] as Record<string, unknown>)["sessionId"]).slice(0, 8)
            : "unknown";
        toast.error(`Agent ${sessionId} appears stuck`);
      } else if (name === "agent.spawned") {
        toast.add("Agent spawned", "info", 2000);
      } else if (name === "ci.failed") {
        toast.error("CI check failed");
      } else if (name === "pr.created") {
        toast.success("Pull request created");
      }
    },
    [queryClient, toast],
  );

  return useDaemonEvents(handleEvent);
}
