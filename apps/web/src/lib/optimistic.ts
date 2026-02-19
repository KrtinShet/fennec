import type { QueryClient, QueryKey } from "@tanstack/react-query";

/**
 * Creates consistent optimistic update handlers for React Query mutations.
 *
 * Provides `onMutate` (snapshot + optimistic write), `onError` (rollback),
 * and `onSettled` (invalidate) callbacks.
 */

interface OptimisticListUpdateOptions<TItem, TVariables> {
  queryClient: QueryClient;
  queryKey: QueryKey;
  /** Given the mutation variables, produce the updated list from the current cache. */
  updater: (current: TItem[], variables: TVariables) => TItem[];
  /** Additional query keys to invalidate on settled. */
  invalidateKeys?: QueryKey[];
}

export function createOptimisticListMutation<TItem, TVariables>({
  queryClient,
  queryKey,
  updater,
  invalidateKeys,
}: OptimisticListUpdateOptions<TItem, TVariables>) {
  return {
    onMutate: async (variables: TVariables) => {
      // Cancel in-flight queries so they don't overwrite our optimistic update
      await queryClient.cancelQueries({ queryKey });

      // Snapshot current data for rollback
      const previousData = queryClient.getQueryData<TItem[]>(queryKey);

      // Optimistically update
      queryClient.setQueryData<TItem[]>(queryKey, (old) => {
        if (!old) return old;
        return updater(old, variables);
      });

      return { previousData };
    },

    onError: (
      _error: unknown,
      _variables: TVariables,
      context: { previousData?: TItem[] } | undefined,
    ) => {
      // Roll back to snapshot
      if (context?.previousData !== undefined) {
        queryClient.setQueryData(queryKey, context.previousData);
      }
    },

    onSettled: () => {
      // Re-fetch to ensure server state
      queryClient.invalidateQueries({ queryKey });
      if (invalidateKeys) {
        for (const key of invalidateKeys) {
          queryClient.invalidateQueries({ queryKey: key });
        }
      }
    },
  };
}

interface OptimisticDetailUpdateOptions<TItem, TVariables> {
  queryClient: QueryClient;
  queryKey: QueryKey;
  /** Given the mutation variables, produce the updated item from the current cache. */
  updater: (current: TItem, variables: TVariables) => TItem;
  /** Additional query keys to invalidate on settled. */
  invalidateKeys?: QueryKey[];
}

export function createOptimisticDetailMutation<TItem, TVariables>({
  queryClient,
  queryKey,
  updater,
  invalidateKeys,
}: OptimisticDetailUpdateOptions<TItem, TVariables>) {
  return {
    onMutate: async (variables: TVariables) => {
      await queryClient.cancelQueries({ queryKey });

      const previousData = queryClient.getQueryData<TItem>(queryKey);

      queryClient.setQueryData<TItem>(queryKey, (old) => {
        if (!old) return old;
        return updater(old, variables);
      });

      return { previousData };
    },

    onError: (
      _error: unknown,
      _variables: TVariables,
      context: { previousData?: TItem } | undefined,
    ) => {
      if (context?.previousData !== undefined) {
        queryClient.setQueryData(queryKey, context.previousData);
      }
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey });
      if (invalidateKeys) {
        for (const key of invalidateKeys) {
          queryClient.invalidateQueries({ queryKey: key });
        }
      }
    },
  };
}
