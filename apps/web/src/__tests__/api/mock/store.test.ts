import { describe, it, expect, vi } from "vitest";
import {
  storeEmitter,
  createThread,
  getThreadById,
  getThreadsByProject,
  getThreads,
  createUserMessage,
  createAssistantMessage,
  getMessagesByThread,
  createTask,
  updateTask,
  getTasksByProject,
  createSprint,
  getSprintsByProject,
  createProject,
  getProjectsByWorkspace,
} from "@/api/mock/store";

describe("StoreEmitter", () => {
  it("fires listeners on emit", () => {
    const listener = vi.fn();
    storeEmitter.on("threads", listener);
    storeEmitter.emit("threads");
    expect(listener).toHaveBeenCalledOnce();
    storeEmitter.off("threads", listener);
  });

  it("unsubscribe removes listener", () => {
    const listener = vi.fn();
    const unsub = storeEmitter.on("messages", listener);
    unsub();
    storeEmitter.emit("messages");
    expect(listener).not.toHaveBeenCalled();
  });
});

describe("Thread Operations", () => {
  it("createThread returns ID starting with thr_", () => {
    const id = createThread("Test Thread", "general", "ws_1", "proj_1");
    expect(id).toMatch(/^thr_/);
  });

  it("getThreadById finds a created thread", () => {
    const id = createThread("Find Me", "general", "ws_1", "proj_1");
    const thread = getThreadById(id);
    expect(thread).toBeDefined();
    expect(thread!.title).toBe("Find Me");
  });

  it("getThreadsByProject filters correctly", () => {
    const projId = "proj_test_filter_" + Date.now();
    createThread("A", "general", "ws_1", projId);
    createThread("B", "general", "ws_1", projId);
    const filtered = getThreadsByProject(projId);
    expect(filtered).toHaveLength(2);
    expect(filtered.every((t) => t.projectId === projId)).toBe(true);
  });
});

describe("Message Operations", () => {
  it("createUserMessage and createAssistantMessage add to store", () => {
    const threadId = createThread("Msg Thread", "general", "ws_1", "proj_1");
    const uid = createUserMessage(threadId, "Hello");
    const aid = createAssistantMessage(threadId, "Hi there", "text");
    expect(uid).toMatch(/^msg_/);
    expect(aid).toMatch(/^msg_/);

    const msgs = getMessagesByThread(threadId);
    expect(msgs).toHaveLength(2);
    expect(msgs[0].role).toBe("user");
    expect(msgs[1].role).toBe("assistant");
  });

  it("addMessage updates parent thread metadata", () => {
    const threadId = createThread("Meta Thread", "general", "ws_1", "proj_1");
    createUserMessage(threadId, "Some content here");

    const thread = getThreadById(threadId);
    expect(thread!.messageCount).toBe(1);
    expect(thread!.lastMessagePreview).toBe("Some content here");
  });
});

describe("Task Operations", () => {
  it("createTask sets defaults (status pending, source manual)", () => {
    const id = createTask({
      title: "Test Task",
      description: "A test",
      priority: "medium",
      projectId: "proj_1",
      workspaceId: "ws_1",
    });
    expect(id).toMatch(/^tsk_/);

    const found = getTasksByProject("proj_1").find((t) => t.id === id);
    expect(found).toBeDefined();
    expect(found!.status).toBe("pending");
    expect(found!.source).toBe("manual");
  });

  it("updateTask merges updates", () => {
    const id = createTask({
      title: "Update Me",
      description: "desc",
      priority: "low",
      projectId: "proj_upd",
      workspaceId: "ws_1",
    });
    updateTask(id, { status: "running", priority: "high" });

    const found = getTasksByProject("proj_upd").find((t) => t.id === id);
    expect(found!.status).toBe("running");
    expect(found!.priority).toBe("high");
    expect(found!.title).toBe("Update Me"); // unchanged fields preserved
  });

  it("getTasksByProject filters correctly", () => {
    const projId = "proj_task_filter_" + Date.now();
    createTask({
      title: "T1",
      description: "d",
      priority: "high",
      projectId: projId,
      workspaceId: "ws_1",
    });
    const filtered = getTasksByProject(projId);
    expect(filtered).toHaveLength(1);
    expect(filtered[0].project_id).toBe(projId);
  });
});

describe("Sprint Operations", () => {
  it("createSprint links existing tasks and getSprintsByProject filters", () => {
    const projId = "proj_sprint_" + Date.now();
    const taskId = createTask({
      title: "Sprint Task",
      description: "d",
      priority: "medium",
      projectId: projId,
      workspaceId: "ws_1",
    });

    const sprintId = createSprint({
      name: "Sprint 1",
      goal: "Ship it",
      workspaceId: "ws_1",
      projectId: projId,
      taskIds: [taskId],
      startDate: "2025-01-01",
      endDate: "2025-01-14",
    });

    expect(sprintId).toMatch(/^spr_/);
    const sprints = getSprintsByProject(projId);
    expect(sprints).toHaveLength(1);
    expect(sprints[0].tasks).toHaveLength(1);
    expect(sprints[0].tasks[0].title).toBe("Sprint Task");
  });
});

describe("Project Operations", () => {
  it("createProject generates project with repository", () => {
    const id = createProject({
      name: "test-proj",
      repoUrl: "https://github.com/test/repo",
      language: "TypeScript",
      workspaceId: "ws_proj_test",
    });
    expect(id).toMatch(/^proj_/);

    const projects = getProjectsByWorkspace("ws_proj_test");
    expect(projects).toHaveLength(1);
    expect(projects[0].repositories).toHaveLength(1);
    expect(projects[0].repositories[0].url).toBe(
      "https://github.com/test/repo",
    );
    expect(projects[0].languages).toContain("TypeScript");
  });
});
