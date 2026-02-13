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
  it("creates a project and returns its id", async () => {
    const { result } = renderHook(() => useCreateProject(WS_ACME), {
      wrapper: createWrapper(),
    });

    let projectId: string | undefined;

    await act(async () => {
      projectId = await result.current.mutateAsync({
        name: "Test Project",
        repoUrl: "https://github.com/test/repo",
        language: "TypeScript",
      });
    });

    expect(projectId).toBeDefined();
    expect(typeof projectId).toBe("string");

    const created = getProjectById(projectId!);
    expect(created).toBeDefined();
    expect(created!.name).toBe("Test Project");
    expect(created!.workspace_id).toBe(WS_ACME);
  });
});

describe("useUpdateProject", () => {
  it("updates project fields", async () => {
    // Create a project first
    const createHook = renderHook(() => useCreateProject(WS_ACME), {
      wrapper: createWrapper(),
    });

    let projectId: string | undefined;
    await act(async () => {
      projectId = await createHook.result.current.mutateAsync({
        name: "Project to update",
        repoUrl: "https://github.com/test/update",
        language: "Go",
      });
    });

    expect(projectId).toBeDefined();

    // Now update it
    const updateHook = renderHook(() => useUpdateProject(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await updateHook.result.current.mutateAsync({
        id: projectId!,
        updates: {
          name: "Updated Project Name",
          description: "New description",
        },
      });
    });

    const updated = getProjectById(projectId!);
    expect(updated).toBeDefined();
    expect(updated!.name).toBe("Updated Project Name");
    expect(updated!.description).toBe("New description");
  });
});

describe("useDeleteProject", () => {
  it("deletes a project from the store", async () => {
    // Create a project first
    const createHook = renderHook(() => useCreateProject(WS_ACME), {
      wrapper: createWrapper(),
    });

    let projectId: string | undefined;
    await act(async () => {
      projectId = await createHook.result.current.mutateAsync({
        name: "Project to delete",
        repoUrl: "https://github.com/test/delete",
        language: "Rust",
      });
    });

    expect(getProjectById(projectId!)).toBeDefined();

    // Delete it
    const deleteHook = renderHook(() => useDeleteProject(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await deleteHook.result.current.mutateAsync(projectId!);
    });

    expect(getProjectById(projectId!)).toBeUndefined();
  });
});
