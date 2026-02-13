import { renderHook, act, waitFor } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import {
  useGetSprints,
  useGetSprint,
  useCreateSprint,
  useUpdateSprint,
  useDeleteSprint,
  useStartSprint,
  useCompleteSprint,
} from "@/api/sprint";
import { createWrapper } from "../utils/wrapper";
import {
  getSprintsByProject,
  getSprintById,
  createSprint,
} from "@/api/mock/store";

const PROJ_ACME_FE = "proj_ac01fe";
const WS_ACME = "ws_a1b2c3d4";

describe("useGetSprints", () => {
  it("returns sprints for a valid projectId", async () => {
    const { result } = renderHook(() => useGetSprints(PROJ_ACME_FE), {
      wrapper: createWrapper(),
    });

    expect(result.current.sprintsLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.sprintsLoading).toBe(false);
    });

    const expected = getSprintsByProject(PROJ_ACME_FE);
    expect(result.current.sprints).toHaveLength(expected.length);
    expect(result.current.sprintsError).toBeNull();
  });

  it("returns empty for unknown projectId", async () => {
    const { result } = renderHook(() => useGetSprints("proj_nonexistent"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.sprintsLoading).toBe(false);
    });

    expect(result.current.sprints).toHaveLength(0);
    expect(result.current.sprintsEmpty).toBe(true);
  });
});

describe("useGetSprint", () => {
  it("returns a single sprint by id", async () => {
    // Create a sprint to fetch
    const sprintId = createSprint({
      name: "Test Sprint for Get",
      goal: "Test goal",
      workspaceId: WS_ACME,
      projectId: PROJ_ACME_FE,
      taskIds: [],
      startDate: "2025-01-01",
      endDate: "2025-01-14",
    }).id;

    const { result } = renderHook(() => useGetSprint(sprintId), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.sprintLoading).toBe(false);
    });

    expect(result.current.sprint).toBeDefined();
    expect(result.current.sprint?.id).toBe(sprintId);
    expect(result.current.sprint?.name).toBe("Test Sprint for Get");
  });
});

describe("useCreateSprint", () => {
  it("creates a sprint with planning status", async () => {
    const { result } = renderHook(
      () => useCreateSprint(WS_ACME, PROJ_ACME_FE),
      { wrapper: createWrapper() },
    );

    let sprintId: string | undefined;

    await act(async () => {
      const sprint = await result.current.mutateAsync({
        name: "Sprint from vitest",
        goal: "Test sprint creation",
        taskIds: [],
        startDate: "2025-02-01",
        endDate: "2025-02-14",
      });
      sprintId = sprint.id;
    });

    expect(sprintId).toBeDefined();
    expect(typeof sprintId).toBe("string");

    const stored = getSprintById(sprintId!);
    expect(stored).toBeDefined();
    expect(stored!.status).toBe("planning");
    expect(stored!.name).toBe("Sprint from vitest");
  });
});

describe("useUpdateSprint", () => {
  it("updates sprint fields", async () => {
    const sprintId = createSprint({
      name: "Sprint to update",
      goal: "Will be updated",
      workspaceId: WS_ACME,
      projectId: PROJ_ACME_FE,
      taskIds: [],
      startDate: "2025-03-01",
      endDate: "2025-03-14",
    }).id;

    const { result } = renderHook(() => useUpdateSprint(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync({
        id: sprintId,
        updates: { name: "Updated sprint name", goal: "Updated goal" },
      });
    });

    const stored = getSprintById(sprintId);
    expect(stored).toBeDefined();
    expect(stored!.name).toBe("Updated sprint name");
    expect(stored!.goal).toBe("Updated goal");
  });
});

describe("useDeleteSprint", () => {
  it("removes a sprint from the store", async () => {
    const sprintId = createSprint({
      name: "Sprint to delete",
      goal: "Will be deleted",
      workspaceId: WS_ACME,
      projectId: PROJ_ACME_FE,
      taskIds: [],
      startDate: "2025-04-01",
      endDate: "2025-04-14",
    }).id;

    expect(getSprintById(sprintId)).toBeDefined();

    const { result } = renderHook(() => useDeleteSprint(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync(sprintId);
    });

    expect(getSprintById(sprintId)).toBeUndefined();
  });
});

describe("useStartSprint", () => {
  it("sets sprint status to active", async () => {
    const sprintId = createSprint({
      name: "Sprint to start",
      goal: "Will be started",
      workspaceId: WS_ACME,
      projectId: PROJ_ACME_FE,
      taskIds: [],
      startDate: "2025-05-01",
      endDate: "2025-05-14",
    }).id;

    expect(getSprintById(sprintId)!.status).toBe("planning");

    const { result } = renderHook(() => useStartSprint(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync(sprintId);
    });

    const stored = getSprintById(sprintId);
    expect(stored!.status).toBe("active");
    expect(stored!.start_date).toBeDefined();
  });
});

describe("useCompleteSprint", () => {
  it("sets sprint status to completed", async () => {
    const sprintId = createSprint({
      name: "Sprint to complete",
      goal: "Will be completed",
      workspaceId: WS_ACME,
      projectId: PROJ_ACME_FE,
      taskIds: [],
      startDate: "2025-06-01",
      endDate: "2025-06-14",
    }).id;

    const { result } = renderHook(() => useCompleteSprint(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync(sprintId);
    });

    const stored = getSprintById(sprintId);
    expect(stored!.status).toBe("completed");
    expect(stored!.end_date).toBeDefined();
  });
});
