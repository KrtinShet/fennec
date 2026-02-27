"use client";

import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

interface ChatInputProps {
  onSend: (content: string) => void;
  disabled?: boolean;
}

export function ChatInput({ onSend, disabled = false }: ChatInputProps) {
  const [value, setValue] = useState("");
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
    // Auto-resize textarea
    const ta = e.target;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`;
  }, []);

  return (
    <div className="border-t border-charcoal-50/15 bg-charcoal-300 px-4 py-3">
      <div className="flex items-end gap-2">
        <div className="relative flex-1">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder={disabled ? "Agent is processing..." : "Type a message... (Enter to send, Shift+Enter for newline)"}
            rows={1}
            className="w-full resize-none rounded-lg border border-charcoal-50/30 bg-charcoal-400 px-3 py-2.5 text-sm text-cream-100 placeholder:text-cream-500/60 outline-none transition-colors focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
          />
          {value.length > 500 && (
            <span className="absolute bottom-1 right-2 text-[10px] text-cream-500/50">
              {value.length}
            </span>
          )}
        </div>
        <Button
          size="md"
          variant="primary"
          onClick={handleSend}
          disabled={disabled || !value.trim()}
          className="shrink-0"
        >
          {disabled ? (
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-white/60 animate-pulse-dot" />
              Processing
            </span>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          )}
        </Button>
      </div>
    </div>
  );
}
