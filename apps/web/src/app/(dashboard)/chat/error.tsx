"use client";

import { ErrorFallback } from "@/components/ui/data-boundary";

export default function ChatError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorFallback
      title="Thread Error"
      message={error.message}
      onRetry={reset}
    />
  );
}
