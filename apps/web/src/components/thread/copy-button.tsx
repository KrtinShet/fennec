"use client";

import { useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Copy, Check } from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface CopyButtonProps {
  text: string;
  className?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function CopyButton({ text, className }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // Clipboard API not available
      }
    },
    [text],
  );

  return (
    <button
      onClick={handleCopy}
      className={cn(
        "flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] transition-all duration-150",
        "text-muted-foreground/40 hover:text-foreground/70 hover:bg-muted/40",
        copied && "text-emerald-400 hover:text-emerald-400",
        className,
      )}
      title={copied ? "Copied!" : "Copy"}
    >
      {copied ? (
        <>
          <Check className="h-3 w-3" />
          <span>Copied</span>
        </>
      ) : (
        <Copy className="h-3 w-3" />
      )}
    </button>
  );
}
