"use client";

import { ErrorFallback } from "@/components/ui/data-boundary";

export default function TasksError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorFallback
      title="Tasks Error"
      message={error.message}
      onRetry={reset}
    />
  );
}
