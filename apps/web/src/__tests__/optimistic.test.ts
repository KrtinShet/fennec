import { describe, it, expect, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import {
  createOptimisticListMutation,
  createOptimisticDetailMutation,
} from "@/lib/optimistic";

describe("createOptimisticListMutation", () => {
  it("optimistically updates list and rolls back on error", async () => {
    const queryClient = new QueryClient();
    const queryKey = ["tasks", "project-1"];

    // Seed cache
    const initialTasks = [
      { id: "1", status: "pending" },
      { id: "2", status: "pending" },
    ];
    queryClient.setQueryData(queryKey, initialTasks);

    type Vars = { id: string; status: string };
    const { onMutate, onError } = createOptimisticListMutation<
      { id: string; status: string },
      Vars
    >({
      queryClient,
      queryKey,
      updater: (tasks, { id, status }) =>
        tasks.map((t) => (t.id === id ? { ...t, status } : t)),
    });

    // Optimistic update
    const context = await onMutate({ id: "1", status: "done" });
    const updated = queryClient.getQueryData<typeof initialTasks>(queryKey);
    expect(updated?.[0]?.status).toBe("done");
    expect(updated?.[1]?.status).toBe("pending");

    // Rollback
    onError(new Error("fail"), { id: "1", status: "done" }, context);
    const rolledBack = queryClient.getQueryData<typeof initialTasks>(queryKey);
    expect(rolledBack?.[0]?.status).toBe("pending");
  });

  it("handles concurrent optimistic updates without corruption", async () => {
    const queryClient = new QueryClient();
    const queryKey = ["tasks", "project-1"];

    const initialTasks = [
      { id: "1", status: "pending" },
      { id: "2", status: "pending" },
      { id: "3", status: "pending" },
    ];
    queryClient.setQueryData(queryKey, initialTasks);

    type Vars = { id: string; status: string };
    const opts = {
      queryClient,
      queryKey,
      updater: (
        tasks: { id: string; status: string }[],
        { id, status }: Vars,
      ) => tasks.map((t) => (t.id === id ? { ...t, status } : t)),
    };

    const mutation1 = createOptimisticListMutation<
      { id: string; status: string },
      Vars
    >(opts);
    const mutation2 = createOptimisticListMutation<
      { id: string; status: string },
      Vars
    >(opts);

    // Two concurrent optimistic updates
    const ctx1 = await mutation1.onMutate({ id: "1", status: "done" });
    const ctx2 = await mutation2.onMutate({ id: "2", status: "running" });

    const afterBoth = queryClient.getQueryData<typeof initialTasks>(queryKey);
    expect(afterBoth?.[0]?.status).toBe("done");
    expect(afterBoth?.[1]?.status).toBe("running");
    expect(afterBoth?.[2]?.status).toBe("pending");

    // Rolling back mutation2 should restore task 2 but keep 1 as done
    // Note: ctx2 snapshot was taken after mutation1, so it includes task 1 as done
    mutation2.onError(new Error("fail"), { id: "2", status: "running" }, ctx2);
    const afterRollback =
      queryClient.getQueryData<typeof initialTasks>(queryKey);
    expect(afterRollback?.[0]?.status).toBe("done");
    expect(afterRollback?.[1]?.status).toBe("pending");
  });

  it("appends optimistic message and removes on error", async () => {
    const queryClient = new QueryClient();
    const queryKey = ["messages", "thread-1"];

    const initialMessages = [{ id: "msg-1", content: "Hello" }];
    queryClient.setQueryData(queryKey, initialMessages);

    type Vars = { content: string };
    const { onMutate, onError } = createOptimisticListMutation<
      { id: string; content: string },
      Vars
    >({
      queryClient,
      queryKey,
      updater: (messages, { content }) => [
        ...messages,
        { id: `optimistic-${Date.now()}`, content },
      ],
    });

    const context = await onMutate({ content: "New message" });
    const updated = queryClient.getQueryData<typeof initialMessages>(queryKey);
    expect(updated).toHaveLength(2);
    expect(updated?.[1]?.content).toBe("New message");

    // Rollback removes the optimistic message
    onError(new Error("fail"), { content: "New message" }, context);
    const rolledBack =
      queryClient.getQueryData<typeof initialMessages>(queryKey);
    expect(rolledBack).toHaveLength(1);
    expect(rolledBack?.[0]?.id).toBe("msg-1");
  });
});

describe("createOptimisticDetailMutation", () => {
  it("optimistically updates detail and rolls back on error", async () => {
    const queryClient = new QueryClient();
    const queryKey = ["thread", "thread-1"];

    const initial = { id: "thread-1", status: "active" };
    queryClient.setQueryData(queryKey, initial);

    type Vars = { status: string };
    const { onMutate, onError } = createOptimisticDetailMutation<
      typeof initial,
      Vars
    >({
      queryClient,
      queryKey,
      updater: (thread, { status }) => ({ ...thread, status }),
    });

    const context = await onMutate({ status: "complete" });
    const updated = queryClient.getQueryData<typeof initial>(queryKey);
    expect(updated?.status).toBe("complete");

    onError(new Error("fail"), { status: "complete" }, context);
    const rolledBack = queryClient.getQueryData<typeof initial>(queryKey);
    expect(rolledBack?.status).toBe("active");
  });
});
