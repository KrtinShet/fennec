"use client";

import { cn } from "@/lib/utils";

interface StreamingTextProps {
  content: string;
  isStreaming: boolean;
  className?: string;
}

export function StreamingText({
  content,
  isStreaming,
  className,
}: StreamingTextProps) {
  return (
    <span className={cn("whitespace-pre-wrap break-words", className)}>
      {content}
      {isStreaming && (
        <span className="inline-block w-[2px] h-[1em] bg-[#FF6B2B] align-text-bottom ml-0.5 animate-pulse" />
      )}
    </span>
  );
}
