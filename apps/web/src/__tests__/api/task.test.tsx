import { renderHook, act, waitFor } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import {
  useGetTasks,
  useGetTask,
  useCreateTask,
  useUpdateTask,
  useDeleteTask,
  useAssignTask,
  useRetryTask,
} from "@/api/task";
import { createWrapper } from "../utils/wrapper";
import { getTasksByProject, getTaskById } from "@/api/mock/store";

const PROJ_ACME_FE = "proj_ac01fe";
const WS_ACME = "ws_a1b2c3d4";

describe("useGetTasks", () => {
  it("returns tasks for a valid projectId", async () => {
    const { result } = renderHook(() => useGetTasks(PROJ_ACME_FE, WS_ACME), {
      wrapper: createWrapper(),
    });

    expect(result.current.tasksLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.tasksLoading).toBe(false);
    });

    const expected = getTasksByProject(PROJ_ACME_FE);
    expect(result.current.tasks).toHaveLength(expected.length);
    expect(result.current.tasks.length).toBeGreaterThan(0);
    expect(result.current.tasksError).toBeNull();
  });

  it("returns empty for unknown projectId", async () => {
    const { result } = renderHook(
      () => useGetTasks("proj_nonexistent", WS_ACME),
      { wrapper: createWrapper() },
    );

    await waitFor(() => {
      expect(result.current.tasksLoading).toBe(false);
    });

    expect(result.current.tasks).toHaveLength(0);
    expect(result.current.tasksEmpty).toBe(true);
  });
});

describe("useCreateTask", () => {
  it("creates a task with status pending", async () => {
    const { result } = renderHook(() => useCreateTask(PROJ_ACME_FE, WS_ACME), {
      wrapper: createWrapper(),
    });

    let taskId: string | undefined;

    await act(async () => {
      const task = await result.current.mutateAsync({
        title: "Test task from vitest",
        description: "A task created during testing",
        priority: "medium",
      });
      taskId = task.id;
    });

    expect(taskId).toBeDefined();
    expect(typeof taskId).toBe("string");

    // Verify it appears in the store with pending status
    const storeTasks = getTasksByProject(PROJ_ACME_FE);
    const created = storeTasks.find((t) => t.id === taskId);
    expect(created).toBeDefined();
    expect(created!.status).toBe("pending");
    expect(created!.title).toBe("Test task from vitest");
    expect(created!.priority).toBe("medium");
  });
});

describe("useUpdateTask", () => {
  it("updates task fields", async () => {
    // First create a task to update
    const createHook = renderHook(() => useCreateTask(PROJ_ACME_FE, WS_ACME), {
      wrapper: createWrapper(),
    });

    let taskId: string | undefined;
    await act(async () => {
      const created = await createHook.result.current.mutateAsync({
        title: "Task to update",
        description: "Will be updated",
        priority: "low",
      });
      taskId = created.id;
    });

    expect(taskId).toBeDefined();

    // Now update it
    const updateHook = renderHook(() => useUpdateTask(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await updateHook.result.current.mutateAsync({
        id: taskId!,
        updates: { title: "Updated title", priority: "high" },
      });
    });

    // Verify the update in the store
    const storeTasks = getTasksByProject(PROJ_ACME_FE);
    const updated = storeTasks.find((t) => t.id === taskId);
    expect(updated).toBeDefined();
    expect(updated!.title).toBe("Updated title");
    expect(updated!.priority).toBe("high");
  });
});

describe("useGetTask", () => {
  it("returns a single task by id", async () => {
    // Create a task first
    const createHook = renderHook(() => useCreateTask(PROJ_ACME_FE, WS_ACME), {
      wrapper: createWrapper(),
    });

    let taskId: string | undefined;
    await act(async () => {
      const created = await createHook.result.current.mutateAsync({
        title: "Single task lookup",
        description: "For useGetTask test",
        priority: "high",
      });
      taskId = created.id;
    });

    const { result } = renderHook(() => useGetTask(taskId!), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.taskLoading).toBe(false);
    });

    expect(result.current.task).toBeDefined();
    expect(result.current.task!.id).toBe(taskId);
    expect(result.current.task!.title).toBe("Single task lookup");
  });
});

describe("useDeleteTask", () => {
  it("removes a task from the store", async () => {
    const createHook = renderHook(() => useCreateTask(PROJ_ACME_FE, WS_ACME), {
      wrapper: createWrapper(),
    });

    let taskId: string | undefined;
    await act(async () => {
      const created = await createHook.result.current.mutateAsync({
        title: "Task to delete",
        description: "Will be deleted",
        priority: "low",
      });
      taskId = created.id;
    });

    expect(getTaskById(taskId!)).toBeDefined();

    const deleteHook = renderHook(() => useDeleteTask(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await deleteHook.result.current.mutateAsync(taskId!);
    });

    expect(getTaskById(taskId!)).toBeUndefined();
  });
});

describe("useAssignTask", () => {
  it("assigns a user to a task", async () => {
    const createHook = renderHook(() => useCreateTask(PROJ_ACME_FE, WS_ACME), {
      wrapper: createWrapper(),
    });

    let taskId: string | undefined;
    await act(async () => {
      const created = await createHook.result.current.mutateAsync({
        title: "Task to assign",
        description: "Will be assigned",
        priority: "medium",
      });
      taskId = created.id;
    });

    const assignHook = renderHook(() => useAssignTask(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await assignHook.result.current.mutateAsync({
        id: taskId!,
        userId: "user_123",
      });
    });

    const task = getTaskById(taskId!);
    expect(task).toBeDefined();
    expect((task as unknown as Record<string, unknown>).assigned_to).toBe(
      "user_123",
    );
  });
});

describe("useRetryTask", () => {
  it("resets a failed task to pending", async () => {
    const createHook = renderHook(() => useCreateTask(PROJ_ACME_FE, WS_ACME), {
      wrapper: createWrapper(),
    });

    let taskId: string | undefined;
    await act(async () => {
      const created = await createHook.result.current.mutateAsync({
        title: "Task to retry",
        description: "Will fail then retry",
        priority: "high",
      });
      taskId = created.id;
    });

    // Manually set to failed via update
    const updateHook = renderHook(() => useUpdateTask(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await updateHook.result.current.mutateAsync({
        id: taskId!,
        updates: { status: "failed" },
      });
    });

    expect(getTaskById(taskId!)!.status).toBe("failed");

    const retryHook = renderHook(() => useRetryTask(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await retryHook.result.current.mutateAsync(taskId!);
    });

    expect(getTaskById(taskId!)!.status).toBe("pending");
  });
});
