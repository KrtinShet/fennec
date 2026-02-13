import { renderHook, act, waitFor } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import {
  useGetFlows,
  useGetFlow,
  useCreateFlow,
  useUpdateFlow,
  useDeleteFlow,
  useTriggerFlow,
  useGetFlowRuns,
} from "@/api/flow";
import { createWrapper } from "../utils/wrapper";
import {
  getFlowsByProject,
  getFlowById,
  getFlowRunsByFlowId,
} from "@/api/mock/store";

const PROJ_ACME_FE = "proj_ac01fe";
const WS_ACME = "ws_a1b2c3d4";

describe("useGetFlows", () => {
  it("returns flows for a valid projectId", async () => {
    const { result } = renderHook(() => useGetFlows(PROJ_ACME_FE), {
      wrapper: createWrapper(),
    });

    expect(result.current.flowsLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.flowsLoading).toBe(false);
    });

    const expected = getFlowsByProject(PROJ_ACME_FE);
    expect(result.current.flows).toHaveLength(expected.length);
    expect(result.current.flowsError).toBeNull();
  });

  it("returns empty for unknown projectId", async () => {
    const { result } = renderHook(() => useGetFlows("proj_nonexistent"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.flowsLoading).toBe(false);
    });

    expect(result.current.flows).toHaveLength(0);
    expect(result.current.flowsEmpty).toBe(true);
  });
});

describe("useGetFlow", () => {
  it("returns a single flow by id", async () => {
    const flows = getFlowsByProject(PROJ_ACME_FE);
    const flowId = flows[0]?.id;
    if (!flowId) return;

    const { result } = renderHook(() => useGetFlow(flowId), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.flowLoading).toBe(false);
    });

    expect(result.current.flow).toBeDefined();
    expect(result.current.flow!.id).toBe(flowId);
  });
});

describe("useCreateFlow", () => {
  it("creates a flow with status draft", async () => {
    const { result } = renderHook(() => useCreateFlow(PROJ_ACME_FE, WS_ACME), {
      wrapper: createWrapper(),
    });

    let flowId: string | undefined;

    await act(async () => {
      flowId = await result.current.mutateAsync({
        name: "Test Flow",
        description: "A flow created during testing",
      });
    });

    expect(flowId).toBeDefined();
    expect(typeof flowId).toBe("string");

    const created = getFlowById(flowId!);
    expect(created).toBeDefined();
    expect(created!.status).toBe("draft");
    expect(created!.name).toBe("Test Flow");
    expect(created!.project_id).toBe(PROJ_ACME_FE);
  });
});

describe("useUpdateFlow", () => {
  it("updates flow fields", async () => {
    const createHook = renderHook(() => useCreateFlow(PROJ_ACME_FE, WS_ACME), {
      wrapper: createWrapper(),
    });

    let flowId: string | undefined;
    await act(async () => {
      flowId = await createHook.result.current.mutateAsync({
        name: "Flow to update",
        description: "Will be updated",
      });
    });

    expect(flowId).toBeDefined();

    const updateHook = renderHook(() => useUpdateFlow(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await updateHook.result.current.mutateAsync({
        id: flowId!,
        updates: { name: "Updated Flow", status: "active" },
      });
    });

    const updated = getFlowById(flowId!);
    expect(updated).toBeDefined();
    expect(updated!.name).toBe("Updated Flow");
    expect(updated!.status).toBe("active");
  });
});

describe("useDeleteFlow", () => {
  it("removes a flow from the store", async () => {
    const createHook = renderHook(() => useCreateFlow(PROJ_ACME_FE, WS_ACME), {
      wrapper: createWrapper(),
    });

    let flowId: string | undefined;
    await act(async () => {
      flowId = await createHook.result.current.mutateAsync({
        name: "Flow to delete",
        description: "Will be deleted",
      });
    });

    expect(getFlowById(flowId!)).toBeDefined();

    const deleteHook = renderHook(() => useDeleteFlow(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await deleteHook.result.current.mutateAsync(flowId!);
    });

    expect(getFlowById(flowId!)).toBeUndefined();
  });
});

describe("useTriggerFlow", () => {
  it("creates a flow run", async () => {
    const createHook = renderHook(() => useCreateFlow(PROJ_ACME_FE, WS_ACME), {
      wrapper: createWrapper(),
    });

    let flowId: string | undefined;
    await act(async () => {
      flowId = await createHook.result.current.mutateAsync({
        name: "Flow to trigger",
        description: "Will be triggered",
      });
    });

    const triggerHook = renderHook(() => useTriggerFlow(), {
      wrapper: createWrapper(),
    });

    let runId: string | undefined;
    await act(async () => {
      runId = await triggerHook.result.current.mutateAsync({
        flowId: flowId!,
      });
    });

    expect(runId).toBeDefined();

    const runs = getFlowRunsByFlowId(flowId!);
    expect(runs.length).toBeGreaterThan(0);
    expect(runs[0].status).toBe("running");
  });
});

describe("useGetFlowRuns", () => {
  it("returns runs for a flow", async () => {
    const flows = getFlowsByProject(PROJ_ACME_FE);
    const flowId = flows[0]?.id;
    if (!flowId) return;

    const { result } = renderHook(() => useGetFlowRuns(flowId), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.runsLoading).toBe(false);
    });

    const expected = getFlowRunsByFlowId(flowId);
    expect(result.current.runs).toHaveLength(expected.length);
  });
});
