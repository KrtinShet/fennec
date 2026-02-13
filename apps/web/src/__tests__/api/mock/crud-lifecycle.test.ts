// Integration tests: full create → read → update → delete cycle for each entity

import { describe, it, expect } from "vitest";
import {
  // Workspace
  createWorkspace,
  getWorkspaces,
  getWorkspaceById,
  updateWorkspace,
  deleteWorkspace,
  // Project
  createProject,
  getProjectsByWorkspace,
  getProjectById,
  updateProject,
  deleteProject,
  // Repository
  createRepository,
  getRepositoriesByProject,
  getRepositoryById,
  updateRepository,
  deleteRepository,
  // Task
  createTask,
  getTaskById,
  updateTask,
  deleteTask,
  // Sprint
  createSprint,
  getSprintById,
  updateSprint,
  deleteSprint,
  // Thread
  createThread,
  getThreadById,
  updateThread,
  deleteThread,
  // Flow
  createFlow,
  getFlowsByProject,
  getFlowById,
  updateFlow,
  deleteFlow,
  // Activity
  logActivity,
  getActivityByProject,
  // Cost
  getCostsByProject,
} from "@/api/mock/store";

describe("Workspace CRUD lifecycle", () => {
  it("create → read → update → delete", () => {
    const id = createWorkspace({ name: "Lifecycle WS", description: "test" });
    expect(getWorkspaceById(id)).toBeDefined();
    expect(getWorkspaceById(id)!.name).toBe("Lifecycle WS");

    updateWorkspace(id, { name: "Updated WS" });
    expect(getWorkspaceById(id)!.name).toBe("Updated WS");

    const before = getWorkspaces().length;
    deleteWorkspace(id);
    expect(getWorkspaces().length).toBe(before - 1);
    expect(getWorkspaceById(id)).toBeUndefined();
  });
});

describe("Project CRUD lifecycle", () => {
  it("create → read → update → delete", () => {
    const wsId = createWorkspace({ name: "Proj WS", description: "d" });
    const proj = createProject({
      name: "Lifecycle Proj",
      workspaceId: wsId,
    });
    const id = proj.id;

    expect(getProjectById(id)).toBeDefined();
    expect(getProjectById(id)!.name).toBe("Lifecycle Proj");
    expect(getProjectsByWorkspace(wsId).some((p) => p.id === id)).toBe(true);

    updateProject(id, { name: "Updated Proj", status: "active" });
    expect(getProjectById(id)!.name).toBe("Updated Proj");
    expect(getProjectById(id)!.status).toBe("active");

    deleteProject(id);
    expect(getProjectById(id)).toBeUndefined();
  });
});

describe("Repository CRUD lifecycle", () => {
  it("create → read → update → delete", () => {
    const proj = createProject({ name: "Repo LC Proj", workspaceId: "ws_lc" });
    const repo = createRepository({
      projectId: proj.id,
      url: "git@github.com:test/lc-repo.git",
      name: "lc-repo",
      defaultBranch: "main",
      label: "Main",
      languages: ["TypeScript"],
    });

    expect(getRepositoryById(repo.id)).toBeDefined();
    expect(getRepositoryById(repo.id)!.name).toBe("lc-repo");
    expect(
      getRepositoriesByProject(proj.id).some((r) => r.id === repo.id),
    ).toBe(true);

    updateRepository(repo.id, { name: "Updated Repo", status: "inactive" });
    expect(getRepositoryById(repo.id)!.name).toBe("Updated Repo");
    expect(getRepositoryById(repo.id)!.status).toBe("inactive");

    deleteRepository(repo.id);
    expect(getRepositoryById(repo.id)).toBeUndefined();
  });

  it("cascade-deletes when parent project is deleted", () => {
    const proj = createProject({ name: "Cascade Proj", workspaceId: "ws_lc" });
    const r1 = createRepository({ projectId: proj.id, url: "u1", name: "r1" });
    const r2 = createRepository({ projectId: proj.id, url: "u2", name: "r2" });

    deleteProject(proj.id);
    expect(getRepositoryById(r1.id)).toBeUndefined();
    expect(getRepositoryById(r2.id)).toBeUndefined();
  });
});

describe("Task CRUD lifecycle", () => {
  it("create → read → update → delete", () => {
    const id = createTask({
      title: "Lifecycle Task",
      description: "d",
      priority: "medium",
      projectId: "proj_lc_task",
      workspaceId: "ws_lc",
    });

    expect(getTaskById(id)).toBeDefined();
    expect(getTaskById(id)!.status).toBe("pending");

    updateTask(id, { status: "running" });
    expect(getTaskById(id)!.status).toBe("running");

    updateTask(id, {
      status: "done",
      cost_usd: 0.15,
      completed_at: new Date().toISOString(),
    });
    expect(getTaskById(id)!.status).toBe("done");
    expect(getTaskById(id)!.cost_usd).toBe(0.15);

    deleteTask(id);
    expect(getTaskById(id)).toBeUndefined();
  });
});

describe("Sprint CRUD lifecycle", () => {
  it("create → read → update → delete", () => {
    const taskId = createTask({
      title: "Sprint LC Task",
      description: "d",
      priority: "high",
      projectId: "proj_lc_sprint",
      workspaceId: "ws_lc",
    });

    const sprint = createSprint({
      name: "LC Sprint",
      goal: "Test lifecycle",
      workspaceId: "ws_lc",
      projectId: "proj_lc_sprint",
      taskIds: [taskId],
      startDate: "2025-01-01",
      endDate: "2025-01-14",
    });
    const id = sprint.id;

    expect(getSprintById(id)).toBeDefined();
    expect(getSprintById(id)!.status).toBe("planning");
    expect(getSprintById(id)!.tasks).toHaveLength(1);

    updateSprint(id, { status: "active" });
    expect(getSprintById(id)!.status).toBe("active");

    updateSprint(id, { status: "completed" });
    expect(getSprintById(id)!.status).toBe("completed");

    deleteSprint(id);
    expect(getSprintById(id)).toBeUndefined();
  });
});

describe("Thread CRUD lifecycle", () => {
  it("create → read → update → delete", () => {
    const id = createThread("LC Thread", "planning", "ws_lc", "proj_lc_thread");

    expect(getThreadById(id)).toBeDefined();
    expect(getThreadById(id)!.title).toBe("LC Thread");

    updateThread(id, { title: "Updated Thread" });
    expect(getThreadById(id)!.title).toBe("Updated Thread");

    deleteThread(id);
    expect(getThreadById(id)).toBeUndefined();
  });
});

describe("Flow CRUD lifecycle", () => {
  it("create → read → update → delete", () => {
    const id = createFlow({
      name: "LC Flow",
      description: "Test lifecycle",
      projectId: "proj_lc_flow",
      workspaceId: "ws_lc",
    });

    expect(getFlowById(id)).toBeDefined();
    expect(getFlowById(id)!.status).toBe("draft");
    expect(getFlowsByProject("proj_lc_flow").some((f) => f.id === id)).toBe(
      true,
    );

    updateFlow(id, { name: "Updated Flow", status: "active" });
    expect(getFlowById(id)!.name).toBe("Updated Flow");
    expect(getFlowById(id)!.status).toBe("active");

    deleteFlow(id);
    expect(getFlowById(id)).toBeUndefined();
  });
});

describe("Activity + Cost integration", () => {
  it("logActivity creates retrievable events", () => {
    const projId = "proj_lc_activity_" + Date.now();
    logActivity("task_started", "Task started", projId, "ws_lc");
    logActivity("task_completed", "Task completed", projId, "ws_lc");

    const events = getActivityByProject(projId);
    expect(events).toHaveLength(2);
    // Sorted newest first
    expect(events[0].type).toBe("task_completed");
    expect(events[1].type).toBe("task_started");
  });

  it("getCostsByProject aggregates from tasks with cost_usd", () => {
    const projId = "proj_lc_cost_" + Date.now();
    const t1 = createTask({
      title: "Costly task 1",
      description: "d",
      priority: "medium",
      projectId: projId,
      workspaceId: "ws_lc",
    });
    updateTask(t1, { status: "done", cost_usd: 0.25 });

    const t2 = createTask({
      title: "Costly task 2",
      description: "d",
      priority: "low",
      projectId: projId,
      workspaceId: "ws_lc",
    });
    updateTask(t2, { status: "done", cost_usd: 0.1 });

    const costs = getCostsByProject(projId);
    expect(costs).not.toBeNull();
    expect(costs!.summary.total_usd).toBe(0.35);
    expect(costs!.summary.task_count).toBe(2);
    expect(costs!.taskCosts).toHaveLength(2);
  });

  it("getCostsByProject returns null for project with no costs", () => {
    const costs = getCostsByProject("proj_no_costs_" + Date.now());
    expect(costs).toBeNull();
  });
});
