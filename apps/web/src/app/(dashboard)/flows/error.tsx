"use client";

import { ErrorFallback } from "@/components/ui/data-boundary";

export default function FlowsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorFallback
      title="Flows Error"
      message={error.message}
      onRetry={reset}
    />
  );
}
