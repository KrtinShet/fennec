"use client";

import { ErrorFallback } from "@/components/ui/data-boundary";

export default function ThreadDetailError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorFallback
      title="Thread Not Found"
      message={error.message}
      onRetry={reset}
    />
  );
}
