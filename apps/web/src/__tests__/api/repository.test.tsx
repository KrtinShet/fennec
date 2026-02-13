import { renderHook, act, waitFor } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import {
  useGetRepositories,
  useGetRepositoriesByProject,
  useCreateRepository,
  useUpdateRepository,
  useDeleteRepository,
} from "@/api/repository";
import { createWrapper } from "../utils/wrapper";
import {
  createProject,
  getRepositoryById,
  getRepositoriesByWorkspace,
  getRepositoriesByProject,
} from "@/api/mock/store";
import type { ExtendedRepository } from "@/api/mock/data";

const WS_ACME = "ws_a1b2c3d4";
const WS_SIDE = "ws_c9d0e1f2";

describe("useGetRepositories", () => {
  it("returns repositories for a valid workspaceId", async () => {
    const { result } = renderHook(() => useGetRepositories(WS_ACME), {
      wrapper: createWrapper(),
    });

    expect(result.current.repositoriesLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.repositoriesLoading).toBe(false);
    });

    const expected = getRepositoriesByWorkspace(WS_ACME);
    expect(result.current.repositories).toHaveLength(expected.length);
    expect(result.current.repositories.length).toBeGreaterThan(0);
    expect(result.current.repositoriesError).toBeNull();
  });

  it("returns empty for unknown workspaceId", async () => {
    const { result } = renderHook(() => useGetRepositories("ws_nonexistent"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.repositoriesLoading).toBe(false);
    });

    expect(result.current.repositories).toHaveLength(0);
    expect(result.current.repositoriesEmpty).toBe(true);
  });

  it("returns repos from multiple projects in same workspace", async () => {
    const { result } = renderHook(() => useGetRepositories(WS_SIDE), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.repositoriesLoading).toBe(false);
    });

    // WS_SIDE has pxl-scheduler (2 repos), pxl-gpu-runtime (2 repos), pxl-api (1 repo) = 5+ repos
    expect(result.current.repositories.length).toBeGreaterThanOrEqual(5);
    const projectIds = new Set(
      result.current.repositories.map((r) => r.project_id),
    );
    expect(projectIds.size).toBeGreaterThan(1);
  });
});

describe("useGetRepositoriesByProject", () => {
  it("returns repositories for a given project", async () => {
    // ODX project has 2 repos in mock data
    const PROJ_ODX = "proj_my01web";
    const { result } = renderHook(() => useGetRepositoriesByProject(PROJ_ODX), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.repositoriesLoading).toBe(false);
    });

    const expected = getRepositoriesByProject(PROJ_ODX);
    expect(result.current.repositories).toHaveLength(expected.length);
    expect(result.current.repositories.length).toBeGreaterThanOrEqual(2);
    expect(
      result.current.repositories.every((r) => r.project_id === PROJ_ODX),
    ).toBe(true);
  });

  it("returns empty for project with no repos", async () => {
    const { result } = renderHook(
      () => useGetRepositoriesByProject("proj_nonexistent"),
      { wrapper: createWrapper() },
    );

    await waitFor(() => {
      expect(result.current.repositoriesLoading).toBe(false);
    });

    expect(result.current.repositories).toHaveLength(0);
    expect(result.current.repositoriesEmpty).toBe(true);
  });
});

describe("useCreateRepository", () => {
  it("creates a repository and returns it", async () => {
    const proj = createProject({
      name: "hook-test-proj",
      workspaceId: WS_ACME,
    });

    const { result } = renderHook(() => useCreateRepository(), {
      wrapper: createWrapper(),
    });

    let repo: ExtendedRepository | undefined;

    await act(async () => {
      repo = await result.current.mutateAsync({
        projectId: proj.id,
        url: "git@github.com:test/hook-repo.git",
        name: "hook-repo",
        defaultBranch: "develop",
        languages: ["Go"],
      });
    });

    expect(repo).toBeDefined();
    expect(repo!.id).toBeDefined();
    expect(repo!.project_id).toBe(proj.id);
    expect(repo!.name).toBe("hook-repo");
    expect(repo!.default_branch).toBe("develop");
    expect(repo!.languages).toEqual(["Go"]);

    const found = getRepositoryById(repo!.id);
    expect(found).toBeDefined();
    expect(found!.name).toBe("hook-repo");
  });
});

describe("useUpdateRepository", () => {
  it("updates repository fields", async () => {
    const proj = createProject({ name: "upd-proj", workspaceId: WS_ACME });
    const createHook = renderHook(() => useCreateRepository(), {
      wrapper: createWrapper(),
    });

    let repo: ExtendedRepository | undefined;
    await act(async () => {
      repo = await createHook.result.current.mutateAsync({
        projectId: proj.id,
        url: "git@github.com:test/upd-repo.git",
        name: "upd-repo",
      });
    });

    const updateHook = renderHook(() => useUpdateRepository(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await updateHook.result.current.mutateAsync({
        id: repo!.id,
        updates: {
          name: "updated-repo",
          default_branch: "release",
        },
      });
    });

    const updated = getRepositoryById(repo!.id);
    expect(updated!.name).toBe("updated-repo");
    expect(updated!.default_branch).toBe("release");
    expect(updated!.url).toBe("git@github.com:test/upd-repo.git"); // unchanged
  });
});

describe("useDeleteRepository", () => {
  it("deletes a repository from the store", async () => {
    const proj = createProject({ name: "del-proj", workspaceId: WS_ACME });
    const createHook = renderHook(() => useCreateRepository(), {
      wrapper: createWrapper(),
    });

    let repo: ExtendedRepository | undefined;
    await act(async () => {
      repo = await createHook.result.current.mutateAsync({
        projectId: proj.id,
        url: "git@github.com:test/del-repo.git",
        name: "del-repo",
      });
    });

    expect(getRepositoryById(repo!.id)).toBeDefined();

    const deleteHook = renderHook(() => useDeleteRepository(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await deleteHook.result.current.mutateAsync(repo!.id);
    });

    expect(getRepositoryById(repo!.id)).toBeUndefined();
  });
});
