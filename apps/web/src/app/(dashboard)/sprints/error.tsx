"use client";

import { ErrorFallback } from "@/components/ui/data-boundary";

export default function SprintsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorFallback
      title="Sprints Error"
      message={error.message}
      onRetry={reset}
    />
  );
}
