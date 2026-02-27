"use client";

import { useCallback, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import type { ChatMessage } from "@/lib/types";
import { ThreadSidebar } from "./thread-sidebar";
import { MessageArea } from "./message-area";
import { ChatInput } from "./chat-input";

interface ChatLayoutProps {
  projectId?: string;
  threadId?: string;
}

export function ChatLayout({ projectId, threadId }: ChatLayoutProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [sending, setSending] = useState(false);

  const handleThreadSelect = useCallback(
    (id: string) => {
      if (projectId) {
        router.push(`/projects/${projectId}/chat/${id}`);
      } else {
        router.push(`/chat/${id}`);
      }
    },
    [router, projectId],
  );

  const sendMessage = useMutation({
    mutationFn: async (content: string) => {
      if (!threadId) return;
      setSending(true);
      return api.chat.messages.create(threadId, {
        role: "user",
        content,
      });
    },
    onSuccess: (msg: ChatMessage | undefined) => {
      if (msg) {
        void queryClient.invalidateQueries({ queryKey: ["chat", "messages", threadId] });
        void queryClient.invalidateQueries({ queryKey: ["chat", "threads"] });
      }
      setSending(false);
    },
    onError: () => {
      setSending(false);
    },
  });

  const handleSend = useCallback(
    (content: string) => {
      sendMessage.mutate(content);
    },
    [sendMessage],
  );

  return (
    <div className="flex h-full overflow-hidden">
      <ThreadSidebar
        projectId={projectId}
        activeThreadId={threadId}
        onThreadSelect={handleThreadSelect}
      />

      <div className="flex flex-1 flex-col overflow-hidden bg-charcoal-400">
        <MessageArea threadId={threadId ?? null} />
        <ChatInput
          onSend={handleSend}
          disabled={!threadId || sending}
        />
      </div>
    </div>
  );
}
