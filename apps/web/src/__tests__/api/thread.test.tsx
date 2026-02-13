import { renderHook, act, waitFor } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import {
  useGetThreads,
  useGetMessages,
  useSendMessage,
  useUpdateThread,
  useDeleteThread,
  useArchiveThread,
} from "@/api/thread";
import { createWrapper } from "../utils/wrapper";
import {
  getThreadsByProject,
  getThreadById,
  getMessagesByThread,
  createUserMessage,
  createThread,
} from "@/api/mock/store";

// Use real IDs from mock data
const PROJ_ACME_FE = "proj_ac01fe";
const WS_ACME = "ws_a1b2c3d4";
const THREAD_Q1 = "thr_q1review";

describe("useGetThreads", () => {
  it("returns threads for a valid projectId", async () => {
    const { result } = renderHook(() => useGetThreads(PROJ_ACME_FE, WS_ACME), {
      wrapper: createWrapper(),
    });

    // Initially loading
    expect(result.current.threadsLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.threadsLoading).toBe(false);
    });

    // Should have the same threads as the store
    const expected = getThreadsByProject(PROJ_ACME_FE);
    expect(result.current.threads).toHaveLength(expected.length);
    expect(result.current.threads[0]?.projectId).toBe(PROJ_ACME_FE);
    expect(result.current.threadsError).toBeNull();
  });

  it("returns empty array for unknown projectId", async () => {
    const { result } = renderHook(
      () => useGetThreads("proj_nonexistent", WS_ACME),
      { wrapper: createWrapper() },
    );

    await waitFor(() => {
      expect(result.current.threadsLoading).toBe(false);
    });

    expect(result.current.threads).toHaveLength(0);
    expect(result.current.threadsEmpty).toBe(true);
  });
});

describe("useGetMessages", () => {
  it("returns messages for a valid threadId", async () => {
    const { result } = renderHook(() => useGetMessages(THREAD_Q1), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.messagesLoading).toBe(false);
    });

    const expected = getMessagesByThread(THREAD_Q1);
    expect(result.current.messages).toHaveLength(expected.length);
    expect(result.current.messages.length).toBeGreaterThan(0);
    expect(result.current.messages[0]?.threadId).toBe(THREAD_Q1);
    expect(result.current.messagesError).toBeNull();
  });

  it("returns empty array for unknown threadId", async () => {
    const { result } = renderHook(() => useGetMessages("thr_nonexistent"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.messagesLoading).toBe(false);
    });

    expect(result.current.messages).toHaveLength(0);
    expect(result.current.messagesEmpty).toBe(true);
  });
});

describe("useSendMessage", () => {
  it("creates a user message in the store on mutate", async () => {
    const messagesBefore = getMessagesByThread(THREAD_Q1).length;

    const { result } = renderHook(() => useSendMessage(THREAD_Q1), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      result.current.mutate({ content: "Hello from test" });
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    const messagesAfter = getMessagesByThread(THREAD_Q1);
    expect(messagesAfter.length).toBeGreaterThan(messagesBefore);

    const lastUserMsg = messagesAfter.filter((m) => m.role === "user").at(-1);
    expect(lastUserMsg?.content).toBe("Hello from test");
  });
});

describe("useUpdateThread", () => {
  it("updates a thread title in the store", async () => {
    const threadId = createThread(
      "Update Test",
      "freeform",
      WS_ACME,
      PROJ_ACME_FE,
    );

    const { result } = renderHook(() => useUpdateThread(PROJ_ACME_FE), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      result.current.mutate({ threadId, title: "Updated Title" });
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    const updated = getThreadById(threadId);
    expect(updated?.title).toBe("Updated Title");
  });
});

describe("useDeleteThread", () => {
  it("removes a thread and its messages from the store", async () => {
    const threadId = createThread(
      "Delete Test",
      "freeform",
      WS_ACME,
      PROJ_ACME_FE,
    );
    createUserMessage(threadId, "message to delete");

    const { result } = renderHook(() => useDeleteThread(PROJ_ACME_FE), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      result.current.mutate(threadId);
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(getThreadById(threadId)).toBeUndefined();
    expect(getMessagesByThread(threadId)).toHaveLength(0);
  });
});

describe("useArchiveThread", () => {
  it("sets thread status to archived", async () => {
    const threadId = createThread(
      "Archive Test",
      "freeform",
      WS_ACME,
      PROJ_ACME_FE,
    );

    const { result } = renderHook(() => useArchiveThread(PROJ_ACME_FE), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      result.current.mutate(threadId);
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    const archived = getThreadById(threadId);
    expect(archived?.status).toBe("archived");
  });
});
