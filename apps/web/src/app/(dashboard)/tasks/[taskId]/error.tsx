"use client";

import { ErrorFallback } from "@/components/ui/data-boundary";

export default function TaskDetailError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorFallback
      title="Task Not Found"
      message={error.message}
      onRetry={reset}
    />
  );
}
