"use client";

import { ErrorFallback } from "@/components/ui/data-boundary";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorFallback
      title="Dashboard Error"
      message={error.message}
      onRetry={reset}
    />
  );
}
