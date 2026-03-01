"use client";

import { useState } from "react";

interface ErrorBlockProps {
  message: string;
  detail?: string;
  onRetry?: () => void;
}

export function ErrorBlock({ message, detail, onRetry }: ErrorBlockProps) {
  const [showDetail, setShowDetail] = useState(false);

  return (
    <div className="my-2 rounded-lg border border-fennec-red-500/30 bg-fennec-red-900/15 animate-fade-in">
      <div className="flex items-start gap-2.5 px-3.5 py-2.5">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0 text-fennec-red-400">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>

        <div className="flex-1 min-w-0">
          <p className="text-xs text-fennec-red-300">{message}</p>

          {detail && (
            <button
              onClick={() => setShowDetail(!showDetail)}
              className="mt-1 text-[10px] text-fennec-red-400/70 hover:text-fennec-red-300 transition-colors"
            >
              {showDetail ? "Hide details" : "Show details"}
            </button>
          )}

          {showDetail && detail && (
            <pre className="mt-2 max-h-40 overflow-auto rounded bg-bg-sunken/50 p-2 text-[10px] font-mono text-text-secondary whitespace-pre-wrap">
              {detail}
            </pre>
          )}
        </div>

        {onRetry && (
          <button
            onClick={onRetry}
            className="shrink-0 rounded border border-fennec-red-500/30 px-2 py-0.5 text-[10px] font-medium text-fennec-red-400 transition-colors hover:bg-fennec-red-500/10 hover:text-fennec-red-300"
          >
            Retry
          </button>
        )}
      </div>
    </div>
  );
}
