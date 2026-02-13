import { describe, it, expect, vi } from "vitest";
import {
  storeEmitter,
  createProject,
  createRepository,
  getRepositoriesByWorkspace,
  getRepositoriesByProject,
  getRepositoryById,
  updateRepository,
  deleteRepository,
  deleteProject,
} from "@/api/mock/store";

const WS_ID = "ws_repo_test_" + Date.now();

function makeProject(name = "test-proj") {
  return createProject({ name, workspaceId: WS_ID });
}

describe("Repository Store Operations", () => {
  it("createRepository returns an ExtendedRepository with correct fields", () => {
    const proj = makeProject("repo-proj");
    const repo = createRepository({
      projectId: proj.id,
      url: "git@github.com:org/repo.git",
      name: "repo",
    });

    expect(repo.id).toMatch(/^repo_/);
    expect(repo.project_id).toBe(proj.id);
    expect(repo.project_name).toBe("repo-proj");
    expect(repo.workspace_id).toBe(WS_ID);
    expect(repo.url).toBe("git@github.com:org/repo.git");
    expect(repo.name).toBe("repo");
    expect(repo.default_branch).toBe("main");
    expect(repo.label).toBe("repo");
    expect(repo.languages).toEqual([]);
    expect(repo.status).toBe("active");
    expect(repo.last_commit).toBeNull();
    expect(repo.last_commit_at).toBeNull();
  });

  it("createRepository respects optional fields", () => {
    const proj = makeProject();
    const repo = createRepository({
      projectId: proj.id,
      url: "git@github.com:org/custom.git",
      name: "custom",
      defaultBranch: "develop",
      label: "Custom Label",
      languages: ["Rust", "Go"],
    });

    expect(repo.default_branch).toBe("develop");
    expect(repo.label).toBe("Custom Label");
    expect(repo.languages).toEqual(["Rust", "Go"]);
  });

  it("getRepositoryById finds a created repo", () => {
    const proj = makeProject();
    const repo = createRepository({
      projectId: proj.id,
      url: "git@github.com:org/find-me.git",
      name: "find-me",
    });

    const found = getRepositoryById(repo.id);
    expect(found).toBeDefined();
    expect(found!.name).toBe("find-me");
  });

  it("getRepositoryById returns undefined for unknown id", () => {
    expect(getRepositoryById("repo_nonexistent")).toBeUndefined();
  });

  it("getRepositoriesByProject filters by project", () => {
    const proj1 = makeProject("proj-a");
    const proj2 = makeProject("proj-b");

    createRepository({ projectId: proj1.id, url: "u1", name: "r1" });
    createRepository({ projectId: proj1.id, url: "u2", name: "r2" });
    createRepository({ projectId: proj2.id, url: "u3", name: "r3" });

    const repos1 = getRepositoriesByProject(proj1.id);
    const repos2 = getRepositoriesByProject(proj2.id);

    expect(repos1).toHaveLength(2);
    expect(repos2).toHaveLength(1);
    expect(repos1.every((r) => r.project_id === proj1.id)).toBe(true);
  });

  it("getRepositoriesByWorkspace filters by workspace", () => {
    const uniqueWs = "ws_unique_" + Date.now();
    const proj = createProject({ name: "ws-proj", workspaceId: uniqueWs });
    createRepository({ projectId: proj.id, url: "u", name: "ws-repo" });

    const repos = getRepositoriesByWorkspace(uniqueWs);
    expect(repos.length).toBeGreaterThanOrEqual(1);
    expect(repos.every((r) => r.workspace_id === uniqueWs)).toBe(true);
  });

  it("updateRepository merges updates", () => {
    const proj = makeProject();
    const repo = createRepository({
      projectId: proj.id,
      url: "git@github.com:org/upd.git",
      name: "upd",
    });

    updateRepository(repo.id, {
      name: "updated-name",
      default_branch: "develop",
      languages: ["Python"],
    });

    const updated = getRepositoryById(repo.id);
    expect(updated!.name).toBe("updated-name");
    expect(updated!.default_branch).toBe("develop");
    expect(updated!.languages).toEqual(["Python"]);
    // Unchanged fields preserved
    expect(updated!.url).toBe("git@github.com:org/upd.git");
  });

  it("deleteRepository removes the repo", () => {
    const proj = makeProject();
    const repo = createRepository({
      projectId: proj.id,
      url: "u",
      name: "to-delete",
    });

    expect(getRepositoryById(repo.id)).toBeDefined();
    deleteRepository(repo.id);
    expect(getRepositoryById(repo.id)).toBeUndefined();
  });

  it("deleteProject cascade-deletes repositories", () => {
    const proj = makeProject("cascade-proj");
    const r1 = createRepository({ projectId: proj.id, url: "u1", name: "c1" });
    const r2 = createRepository({ projectId: proj.id, url: "u2", name: "c2" });

    expect(getRepositoryById(r1.id)).toBeDefined();
    expect(getRepositoryById(r2.id)).toBeDefined();

    deleteProject(proj.id);

    expect(getRepositoryById(r1.id)).toBeUndefined();
    expect(getRepositoryById(r2.id)).toBeUndefined();
  });

  it("emits 'repositories' event on create/update/delete", () => {
    const listener = vi.fn();
    const unsub = storeEmitter.on("repositories", listener);

    const proj = makeProject();
    const repo = createRepository({
      projectId: proj.id,
      url: "u",
      name: "evt",
    });
    expect(listener).toHaveBeenCalledTimes(1);

    updateRepository(repo.id, { name: "evt2" });
    expect(listener).toHaveBeenCalledTimes(2);

    deleteRepository(repo.id);
    expect(listener).toHaveBeenCalledTimes(3);

    unsub();
  });
});

describe("Repository CRUD lifecycle", () => {
  it("create → read → update → delete", () => {
    const proj = makeProject("lifecycle-proj");
    const repo = createRepository({
      projectId: proj.id,
      url: "git@github.com:org/lifecycle.git",
      name: "lifecycle",
      defaultBranch: "main",
      label: "Main",
      languages: ["TypeScript"],
    });

    // Read
    expect(getRepositoryById(repo.id)).toBeDefined();
    expect(getRepositoryById(repo.id)!.name).toBe("lifecycle");
    expect(
      getRepositoriesByProject(proj.id).some((r) => r.id === repo.id),
    ).toBe(true);

    // Update
    updateRepository(repo.id, {
      name: "updated-lifecycle",
      status: "inactive",
    });
    expect(getRepositoryById(repo.id)!.name).toBe("updated-lifecycle");
    expect(getRepositoryById(repo.id)!.status).toBe("inactive");

    // Delete
    deleteRepository(repo.id);
    expect(getRepositoryById(repo.id)).toBeUndefined();
  });
});
