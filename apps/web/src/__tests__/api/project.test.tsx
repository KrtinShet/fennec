import { renderHook, act, waitFor } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import {
  useGetProjects,
  useGetProject,
  useCreateProject,
  useUpdateProject,
  useDeleteProject,
} from "@/api/project";
import { createWrapper } from "../utils/wrapper";
import { getProjectsByWorkspace, getProjectById } from "@/api/mock/store";
import type { ExtendedProject } from "@/api/mock/data";

const WS_ACME = "ws_a1b2c3d4";

describe("useGetProjects", () => {
  it("returns projects for a valid workspaceId", async () => {
    const { result } = renderHook(() => useGetProjects(WS_ACME), {
      wrapper: createWrapper(),
    });

    expect(result.current.projectsLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.projectsLoading).toBe(false);
    });

    const expected = getProjectsByWorkspace(WS_ACME);
    expect(result.current.projects).toHaveLength(expected.length);
    expect(result.current.projects.length).toBeGreaterThan(0);
    expect(result.current.projectsError).toBeNull();
  });

  it("returns empty for unknown workspaceId", async () => {
    const { result } = renderHook(() => useGetProjects("ws_nonexistent"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.projectsLoading).toBe(false);
    });

    expect(result.current.projects).toHaveLength(0);
    expect(result.current.projectsEmpty).toBe(true);
  });
});

describe("useGetProject", () => {
  it("returns a single project by id", async () => {
    const allProjects = getProjectsByWorkspace(WS_ACME);
    const targetId = allProjects[0].id;

    const { result } = renderHook(() => useGetProject(targetId), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.projectLoading).toBe(false);
    });

    expect(result.current.project).toBeDefined();
    expect(result.current.project!.id).toBe(targetId);
    expect(result.current.projectError).toBeNull();
  });

  it("returns null for unknown projectId", async () => {
    const { result } = renderHook(() => useGetProject("proj_nonexistent"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.projectLoading).toBe(false);
    });

    expect(result.current.project).toBeNull();
  });
});

describe("useCreateProject", () => {
  it("creates a project and returns it", async () => {
    const { result } = renderHook(() => useCreateProject(WS_ACME), {
      wrapper: createWrapper(),
    });

    let project: ExtendedProject | undefined;

    await act(async () => {
      project = await result.current.mutateAsync({
        name: "Test Project",
      });
    });

    expect(project).toBeDefined();
    expect(project!.id).toBeDefined();

    const created = getProjectById(project!.id);
    expect(created).toBeDefined();
    expect(created!.name).toBe("Test Project");
    expect(created!.workspace_id).toBe(WS_ACME);
  });
});

describe("useUpdateProject", () => {
  it("updates project fields", async () => {
    const createHook = renderHook(() => useCreateProject(WS_ACME), {
      wrapper: createWrapper(),
    });

    let project: ExtendedProject | undefined;
    await act(async () => {
      project = await createHook.result.current.mutateAsync({
        name: "Project to update",
      });
    });

    expect(project).toBeDefined();

    const updateHook = renderHook(() => useUpdateProject(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await updateHook.result.current.mutateAsync({
        id: project!.id,
        updates: {
          name: "Updated Project Name",
          description: "New description",
        },
      });
    });

    const updated = getProjectById(project!.id);
    expect(updated).toBeDefined();
    expect(updated!.name).toBe("Updated Project Name");
    expect(updated!.description).toBe("New description");
  });
});

describe("useDeleteProject", () => {
  it("deletes a project from the store", async () => {
    const createHook = renderHook(() => useCreateProject(WS_ACME), {
      wrapper: createWrapper(),
    });

    let project: ExtendedProject | undefined;
    await act(async () => {
      project = await createHook.result.current.mutateAsync({
        name: "Project to delete",
      });
    });

    expect(getProjectById(project!.id)).toBeDefined();

    const deleteHook = renderHook(() => useDeleteProject(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await deleteHook.result.current.mutateAsync(project!.id);
    });

    expect(getProjectById(project!.id)).toBeUndefined();
  });
});
