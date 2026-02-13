import { renderHook, act, waitFor } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import {
  useGetWorkspaces,
  useCreateWorkspace,
  useUpdateWorkspace,
  useDeleteWorkspace,
} from "@/api/workspace";
import { createWrapper } from "../utils/wrapper";
import { getWorkspaces, getWorkspaceById } from "@/api/mock/store";

describe("useGetWorkspaces", () => {
  it("returns all workspaces", async () => {
    const { result } = renderHook(() => useGetWorkspaces(), {
      wrapper: createWrapper(),
    });

    expect(result.current.workspacesLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.workspacesLoading).toBe(false);
    });

    const expected = getWorkspaces();
    expect(result.current.workspaces).toHaveLength(expected.length);
    expect(result.current.workspaces.length).toBeGreaterThan(0);
    expect(result.current.workspacesError).toBeNull();
  });
});

describe("useCreateWorkspace", () => {
  it("creates a workspace and returns its id", async () => {
    const { result } = renderHook(() => useCreateWorkspace(), {
      wrapper: createWrapper(),
    });

    let wsId: string | undefined;

    await act(async () => {
      wsId = await result.current.mutateAsync({
        name: "Test Workspace",
        description: "Created during testing",
      });
    });

    expect(wsId).toBeDefined();
    expect(typeof wsId).toBe("string");

    const created = getWorkspaceById(wsId!);
    expect(created).toBeDefined();
    expect(created!.name).toBe("Test Workspace");
    expect(created!.description).toBe("Created during testing");
  });
});

describe("useUpdateWorkspace", () => {
  it("updates workspace fields", async () => {
    // First create a workspace to update
    const createHook = renderHook(() => useCreateWorkspace(), {
      wrapper: createWrapper(),
    });

    let wsId: string | undefined;
    await act(async () => {
      wsId = await createHook.result.current.mutateAsync({
        name: "Workspace to update",
        description: "Will be updated",
      });
    });

    expect(wsId).toBeDefined();

    // Now update it
    const updateHook = renderHook(() => useUpdateWorkspace(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await updateHook.result.current.mutateAsync({
        id: wsId!,
        updates: { name: "Updated Workspace", accent: "#00FF00" },
      });
    });

    const updated = getWorkspaceById(wsId!);
    expect(updated).toBeDefined();
    expect(updated!.name).toBe("Updated Workspace");
    expect(updated!.accent).toBe("#00FF00");
  });
});

describe("useDeleteWorkspace", () => {
  it("removes a workspace from the store", async () => {
    // First create a workspace to delete
    const createHook = renderHook(() => useCreateWorkspace(), {
      wrapper: createWrapper(),
    });

    let wsId: string | undefined;
    await act(async () => {
      wsId = await createHook.result.current.mutateAsync({
        name: "Workspace to delete",
        description: "Will be deleted",
      });
    });

    expect(wsId).toBeDefined();
    expect(getWorkspaceById(wsId!)).toBeDefined();

    // Now delete it
    const deleteHook = renderHook(() => useDeleteWorkspace(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await deleteHook.result.current.mutateAsync(wsId!);
    });

    expect(getWorkspaceById(wsId!)).toBeUndefined();
  });
});
