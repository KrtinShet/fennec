import { api } from "../lib/api.js";
import type { WorkflowInstance } from "../lib/types.js";
import { usePolling } from "./use-polling.js";

export function useWorkflowStatus(taskId: string | undefined): {
  workflow: WorkflowInstance | null;
  loading: boolean;
} {
  const { data, loading } = usePolling(
    async () => {
      if (!taskId) return null;
      try {
        return await api.workflows.getByTask(taskId);
      } catch {
        return null;
      }
    },
    10_000,
  );

  return { workflow: data ?? null, loading };
}
