"use client";

import { useState, useCallback, useRef } from "react";
import { cn } from "@/lib/utils";
import { Send, Loader2, Square } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { useThreadMessages, useDispatchMessage } from "@/api/thread";
import { useThreadStream } from "@/hooks/use-thread-stream";
import { apiClient } from "@/lib/client";
import { MessageList } from "./message-list";
import { ThreadStatusIndicator } from "./thread-status-indicator";

// ─── Stop Hook ──────────────────────────────────────────────────────────────

function useStopAgent(threadId: string) {
  return useMutation({
    mutationFn: async () => {
      await apiClient(`/api/thread-queue/stop`, {
        method: "POST",
        body: JSON.stringify({
          threadId,
          threadChatId: threadId,
        }),
      });
    },
  });
}

// ─── Message Input ──────────────────────────────────────────────────────────

interface MessageInputProps {
  onSend: (content: string) => void;
  onStop?: () => void;
  disabled?: boolean;
  loading?: boolean;
  isWorking?: boolean;
  isStopping?: boolean;
  placeholder?: string;
}

function MessageInput({
  onSend,
  onStop,
  disabled,
  loading,
  isWorking,
  isStopping,
  placeholder = "Send a message...",
}: MessageInputProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = useCallback(() => {
    const trimmed = value.trim();
    if (!trimmed || disabled || loading) return;
    onSend(trimmed);
    setValue("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }, [value, disabled, loading, onSend]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit],
  );

  const handleInput = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setValue(e.target.value);
      const el = e.target;
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
    },
    [],
  );

  return (
    <div className="border-t border-border/50 bg-background/80 backdrop-blur-sm p-3">
      {/* Stop button */}
      {isWorking && onStop && (
        <div className="mb-2 flex justify-center">
          <button
            onClick={onStop}
            disabled={isStopping}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
              "bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20",
              "disabled:opacity-50 disabled:cursor-not-allowed",
            )}
          >
            {isStopping ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Square className="h-3 w-3 fill-current" />
            )}
            {isStopping ? "Stopping..." : "Stop Agent"}
          </button>
        </div>
      )}

      <div className="flex items-end gap-2">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          rows={1}
          className={cn(
            "flex-1 resize-none rounded-lg border border-border/50 bg-muted/30 px-3 py-2 text-sm",
            "placeholder:text-muted-foreground/40 focus:border-[#FF6B2B]/50 focus:outline-none focus:ring-1 focus:ring-[#FF6B2B]/30",
            "disabled:opacity-50 disabled:cursor-not-allowed",
          )}
        />
        <button
          onClick={handleSubmit}
          disabled={!value.trim() || disabled || loading}
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors",
            "bg-[#FF6B2B] text-white hover:bg-[#FF6B2B]/90",
            "disabled:opacity-30 disabled:cursor-not-allowed",
          )}
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </button>
      </div>
      <p className="mt-1 text-[10px] text-muted-foreground/40">
        {"\u2318"}+Enter to send
      </p>
    </div>
  );
}

// ─── Chat Panel ─────────────────────────────────────────────────────────────

interface ChatPanelProps {
  threadId: string;
  className?: string;
}

export function ChatPanel({ threadId, className }: ChatPanelProps) {
  const { messages, streamingMessages, messagesLoading, isStreaming } =
    useThreadMessages(threadId);
  const dispatch = useDispatchMessage(threadId);
  const stopAgent = useStopAgent(threadId);
  const { threadStatus } = useThreadStream(threadId);

  const handleSend = useCallback(
    (content: string) => {
      dispatch.mutate({ content });
    },
    [dispatch],
  );

  const handleStop = useCallback(() => {
    stopAgent.mutate();
  }, [stopAgent]);

  const isWorking = threadStatus === "working" || threadStatus === "booting";

  return (
    <div className={cn("flex h-full flex-col", className)}>
      {/* Header with status */}
      <div className="flex items-center justify-between border-b border-border/50 px-4 py-2">
        <ThreadStatusIndicator status={threadStatus} />
      </div>

      {/* Message list */}
      {messagesLoading ? (
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <MessageList
          messages={messages}
          streamingMessages={streamingMessages}
          isStreaming={isStreaming}
        />
      )}

      {/* Input */}
      <MessageInput
        onSend={handleSend}
        onStop={handleStop}
        loading={dispatch.isPending}
        isWorking={isWorking}
        isStopping={stopAgent.isPending}
        placeholder={
          isWorking
            ? "Agent is working... message will be queued"
            : "Send a message..."
        }
      />
    </div>
  );
}
