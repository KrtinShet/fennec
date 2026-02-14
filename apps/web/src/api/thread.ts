"use client";

import { useMemo, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Message, MessageAttachment } from "@/types/chat";
import type { ExtendedThread, ThreadType } from "@/api/mock/data";
import { apiClient, USE_REAL_API } from "@/lib/client";
import {
  getThreadsByProject,
  getThreadById,
  getMessagesByThread,
  createThread as storeCreateThread,
  updateThread as storeUpdateThread,
  deleteThread as storeDeleteThread,
  archiveThread as storeArchiveThread,
  createUserMessage,
  createAssistantMessage,
  storeEmitter,
} from "@/api/mock/store";
import {
  generateMockAIResponse,
  generatePRDResponse,
  generateSprintPlanResponse,
} from "@/api/mock/ai-responses";

// ----------------------------------------------------------------------

export function useGetThreads(projectId: string, _workspaceId: string) {
  const queryClient = useQueryClient();

  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["threads", projectId],
    queryFn: async () => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: ExtendedThread[] }>(
          `/api/projects/${projectId}/threads`,
        );
        return res.data;
      }
      return getThreadsByProject(projectId);
    },
    enabled: !!projectId,
  });

  // Subscribe to store changes
  useEffect(() => {
    return storeEmitter.on("threads", () => {
      queryClient.invalidateQueries({ queryKey: ["threads", projectId] });
    });
  }, [projectId, queryClient]);

  const memoizedValue = useMemo(
    () => ({
      threads: (data as ExtendedThread[]) ?? [],
      threadsLoading: isLoading,
      threadsError: error,
      threadsValidating: isRefetching,
      threadsEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useGetThread(threadId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["thread", threadId],
    queryFn: async () => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: ExtendedThread }>(
          `/api/threads/${threadId}`,
        );
        return res.data;
      }
      return getThreadById(threadId);
    },
    enabled: !!threadId,
  });

  const memoizedValue = useMemo(
    () => ({
      thread: data as ExtendedThread | undefined,
      threadLoading: isLoading,
      threadError: error,
      threadValidating: isRefetching,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useCreateThread(workspaceId: string, projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      title,
      type,
      initialMessage,
    }: {
      title: string;
      type: ThreadType;
      initialMessage?: string;
    }) => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: ExtendedThread }>(
          `/api/projects/${projectId}/threads`,
          {
            method: "POST",
            body: JSON.stringify({ title, type, workspaceId }),
          },
        );
        const thread = res.data;
        if (initialMessage) {
          await apiClient(`/api/threads/${thread.id}/messages`, {
            method: "POST",
            body: JSON.stringify({ content: initialMessage, role: "user" }),
          });
        }
        return thread.id;
      }

      const threadId = storeCreateThread(title, type, workspaceId, projectId);

      if (initialMessage) {
        createUserMessage(threadId, initialMessage);
        setTimeout(
          () => {
            const aiResponse = generateMockAIResponse(type, initialMessage);
            createAssistantMessage(threadId, aiResponse);
          },
          1000 + Math.random() * 1000,
        );
      }

      return threadId;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["threads", projectId] });
    },
  });
}

// ----------------------------------------------------------------------

export function useGetMessages(threadId: string) {
  const queryClient = useQueryClient();

  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["messages", threadId],
    queryFn: async () => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: Message[] }>(
          `/api/threads/${threadId}/messages`,
        );
        return res.data;
      }
      return getMessagesByThread(threadId);
    },
    enabled: !!threadId,
  });

  // Subscribe to store changes
  useEffect(() => {
    return storeEmitter.on("messages", () => {
      queryClient.invalidateQueries({ queryKey: ["messages", threadId] });
    });
  }, [threadId, queryClient]);

  const memoizedValue = useMemo(
    () => ({
      messages: (data as Message[]) ?? [],
      messagesLoading: isLoading,
      messagesError: error,
      messagesValidating: isRefetching,
      messagesEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useSendMessage(threadId: string) {
  const queryClient = useQueryClient();
  const threadTypeRef = useRef<ThreadType>("freeform");

  useEffect(() => {
    const thread = getThreadById(threadId);
    if (thread) {
      threadTypeRef.current = thread.type;
    }
  }, [threadId]);

  return useMutation({
    mutationFn: async ({
      content,
      attachments,
      threadType,
    }: {
      content: string;
      attachments?: MessageAttachment[];
      threadType?: ThreadType;
    }) => {
      if (USE_REAL_API) {
        await apiClient<{ data: Message }>(
          `/api/threads/${threadId}/messages`,
          {
            method: "POST",
            body: JSON.stringify({
              content,
              role: "user",
              attachments,
            }),
          },
        );
        return;
      }

      createUserMessage(threadId, content, attachments);

      const type = threadType ?? threadTypeRef.current;
      const lower = content.toLowerCase();

      const isPRDIntent =
        lower.startsWith("/prd") ||
        /\b(generate|create|draft|write|build)\s+(a\s+)?(prd|product\s+requirements?\s+doc)/i.test(
          lower,
        ) ||
        (attachments &&
          attachments.length > 0 &&
          /\b(requirements?|brief|analyze|review|prd|spec)\b/i.test(lower));
      const hasAttachmentsOnly =
        attachments && attachments.length > 0 && !lower.trim();
      const isSprintPlanApproval =
        /\b(prd\s+approved|approve\s+prd|generate\s+sprint\s+plan|create\s+sprint\s+from\s+prd)\b/i.test(
          lower,
        );
      const isTaskIntent =
        lower.startsWith("/task ") ||
        /\b(create|make|add|new)\s+(a\s+)?task\b/.test(lower);
      const isSprintIntent =
        lower.startsWith("/sprint ") ||
        /\b(create|make|plan|start|new)\s+(a\s+)?sprint\b/.test(lower);
      const isHelpCommand = lower.startsWith("/help");

      setTimeout(
        () => {
          if (isHelpCommand) {
            const helpText =
              `Here are the available commands:\n\n` +
              `**/prd** -- Generate a PRD from attached files or requirements\n` +
              `**/task** [title] -- Create a new task\n` +
              `**/sprint** [name] -- Create a new sprint\n` +
              `**/plan** -- Start a planning session\n` +
              `**/notes** -- Extract requirements from meeting notes\n` +
              `**/status** -- Get a project status summary\n` +
              `**/cost** -- Estimate cost for a task or sprint\n` +
              `**/help** -- Show this help message\n\n` +
              `You can also drop files into chat and I'll analyze them, or describe what you want in natural language.`;
            createAssistantMessage(threadId, helpText);
          } else if (isPRDIntent || hasAttachmentsOnly) {
            const sourceName = attachments?.[0]?.name;
            const introMsg = sourceName
              ? `I've analyzed **${sourceName}**${attachments!.length > 1 ? ` and ${attachments!.length - 1} other file(s)` : ""}. Here's the generated PRD based on the extracted requirements:`
              : `I've analyzed your requirements. Here's the generated PRD:`;
            createAssistantMessage(threadId, introMsg);
            setTimeout(() => {
              const prdJson = generatePRDResponse(sourceName);
              createAssistantMessage(threadId, prdJson, "prd_draft");
            }, 800);
          } else if (isSprintPlanApproval) {
            createAssistantMessage(
              threadId,
              `PRD approved! Generating sprint plan with task breakdown...`,
            );
            setTimeout(() => {
              const sprintPlanJson = generateSprintPlanResponse();
              createAssistantMessage(threadId, sprintPlanJson, "sprint_plan");
            }, 800);
          } else if (isTaskIntent) {
            const titleMatch = content.match(/^\/task\s+(.+)/i);
            const naturalMatch = content.match(
              /(?:create|make|add|new)\s+(?:a\s+)?task\s+(?:for|to|called|named|about|:)?\s*(.+)/i,
            );
            const extractedTitle =
              titleMatch?.[1]?.trim() ||
              naturalMatch?.[1]?.trim() ||
              "New task from chat";
            const taskAction = JSON.stringify({
              type: "task_action",
              title: extractedTitle.slice(0, 100),
              description: `Task created from chat: ${extractedTitle}`,
              priority: "medium" as const,
              tags: ["from-chat"],
              reasoning: `Based on your request, I'll create a task for "${extractedTitle}". You can adjust the priority and description before creating it.`,
            });
            createAssistantMessage(threadId, taskAction, "task_action");
          } else if (isSprintIntent) {
            const nameMatch = content.match(/^\/sprint\s+(.+)/i);
            const naturalMatch = content.match(
              /(?:create|make|plan|start|new)\s+(?:a\s+)?sprint\s+(?:for|to|called|named|about|:)?\s*(.+)/i,
            );
            const extractedName =
              nameMatch?.[1]?.trim() ||
              naturalMatch?.[1]?.trim() ||
              "New Sprint";
            const now = new Date();
            const startDate = now.toISOString().slice(0, 10);
            const endDate = new Date(now.getTime() + 14 * 86400000)
              .toISOString()
              .slice(0, 10);
            const sprintAction = JSON.stringify({
              type: "sprint_action",
              name: extractedName.slice(0, 80),
              goal: `Sprint goal: ${extractedName}`,
              suggestedTasks: [
                {
                  title: "Define requirements and scope",
                  priority: "high" as const,
                },
                {
                  title: "Implement core functionality",
                  priority: "high" as const,
                },
                {
                  title: "Write tests and documentation",
                  priority: "medium" as const,
                },
              ],
              startDate,
              endDate,
              reasoning: `I'll set up a 2-week sprint for "${extractedName}". Review the suggested tasks and adjust as needed before creating.`,
            });
            createAssistantMessage(threadId, sprintAction, "sprint_action");
          } else {
            const aiResponse = generateMockAIResponse(type, content);
            createAssistantMessage(threadId, aiResponse);
          }
        },
        1000 + Math.random() * 1000,
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["messages", threadId] });
    },
  });
}

// ----------------------------------------------------------------------

export function useUpdateThread(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      threadId,
      title,
      type,
    }: {
      threadId: string;
      title?: string;
      type?: ThreadType;
    }) => {
      if (USE_REAL_API) {
        await apiClient(`/api/threads/${threadId}`, {
          method: "PUT",
          body: JSON.stringify({ title, type }),
        });
        return;
      }
      storeUpdateThread(threadId, { title, type });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["threads", projectId] });
    },
  });
}

// ----------------------------------------------------------------------

export function useDeleteThread(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (threadId: string) => {
      if (USE_REAL_API) {
        await apiClient(`/api/threads/${threadId}`, { method: "DELETE" });
        return;
      }
      storeDeleteThread(threadId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["threads", projectId] });
    },
  });
}

// ----------------------------------------------------------------------

export function useArchiveThread(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (threadId: string) => {
      if (USE_REAL_API) {
        await apiClient(`/api/threads/${threadId}/archive`, {
          method: "POST",
        });
        return;
      }
      storeArchiveThread(threadId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["threads", projectId] });
    },
  });
}
