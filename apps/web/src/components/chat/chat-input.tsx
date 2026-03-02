"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

interface ChatInputProps {
  onSend: (content: string) => void;
  onCancel?: () => void;
  disabled?: boolean;
  isStreaming?: boolean;
  initialMessage?: string;
  placeholder?: string;
}

export function ChatInput({ onSend, onCancel, disabled = false, isStreaming = false, initialMessage, placeholder }: ChatInputProps) {
  const [value, setValue] = useState(initialMessage ?? "");
  const initializedRef = useRef(false);

  // Prefill from initialMessage on mount
  useEffect(() => {
    if (initialMessage && !initializedRef.current) {
      initializedRef.current = true;
      setValue(initialMessage);
    }
  }, [initialMessage]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = useCallback(() => {
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setValue("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }, [value, disabled, onSend]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend],
  );

  const handleInput = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value);
    const ta = e.target;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`;
  }, []);

  return (
    <div className="border-t border-border-subtle bg-bg-surface px-4 py-3">
      {/* Streaming indicator */}
      {isStreaming && (
        <div className="mb-2 flex items-center gap-2 text-xs text-teal-400">
          <span className="h-2 w-2 rounded-full bg-teal-400 animate-pulse-dot" />
          Agent is working...
        </div>
      )}

      <div className="flex items-end gap-2">
        <div className="relative flex-1">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder={
              placeholder
                ? placeholder
                : isStreaming
                  ? "Agent is processing... You can still type."
                  : "Type a message... (Enter to send, Shift+Enter for newline)"
            }
            rows={1}
            className="w-full resize-none rounded-lg border border-border-default bg-bg-page px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted/60 outline-none transition-colors focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
          />
          {value.length > 500 && (
            <span className="absolute bottom-1 right-2 text-[10px] text-text-muted/50">
              {value.length}
            </span>
          )}
        </div>

        {isStreaming && onCancel ? (
          <Button
            size="md"
            variant="danger"
            onClick={onCancel}
            className="shrink-0"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            </svg>
            Stop
          </Button>
        ) : (
          <Button
            size="md"
            variant="primary"
            onClick={handleSend}
            disabled={disabled || !value.trim()}
            className="shrink-0"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </Button>
        )}
      </div>
    </div>
  );
}
