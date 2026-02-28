"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[fennec] Unhandled error:", error);
  }, [error]);

  return (
    <div className="flex flex-1 items-center justify-center bg-charcoal-500">
      <div className="max-w-md space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-fennec-red-500/15">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="text-fennec-red-400">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-cream-100">Something went wrong</h2>
        <p className="text-sm text-cream-500">
          {error.message || "An unexpected error occurred."}
        </p>
        {error.digest && (
          <p className="font-mono text-[10px] text-cream-500/40">
            Digest: {error.digest}
          </p>
        )}
        <button
          onClick={reset}
          className="rounded-lg bg-charcoal-200 px-4 py-2 text-sm font-medium text-cream-200 transition-colors hover:bg-charcoal-100"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
