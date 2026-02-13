// Extended integration tests: covers assign/retry, archive, flow runs, sprint start/complete

import { describe, it, expect } from "vitest";
import {
  // Task extras
  createTask,
  getTaskById,
  assignTask,
  retryTask,
  updateTask,
  deleteTask,
  // Thread extras
  createThread,
  getThreadById,
  archiveThread,
  deleteThread,
  // Sprint extras
  createSprint,
  getSprintById,
  startSprint,
  completeSprint,
  deleteSprint,
  // Flow extras
  createFlow,
  getFlowById,
  triggerFlowRun,
  getFlowRunsByFlowId,
  approveFlowRun,
  rejectFlowRun,
  deleteFlow,
  // Messages
  createUserMessage,
  createAssistantMessage,
  getMessagesByThread,
} from "@/api/mock/store";

describe("Task assign + retry lifecycle", () => {
  it("assign sets assigned_to, retry resets status", () => {
    const id = createTask({
      title: "Assignable Task",
      description: "d",
      priority: "high",
      projectId: "proj_ext",
      workspaceId: "ws_ext",
    });

    assignTask(id, "user_42");
    expect(getTaskById(id)!.assigned_to).toBe("user_42");

    updateTask(id, { status: "failed", error_message: "OOM" });
    expect(getTaskById(id)!.status).toBe("failed");
    expect(getTaskById(id)!.error_message).toBe("OOM");

    retryTask(id);
    expect(getTaskById(id)!.status).toBe("pending");
    expect(getTaskById(id)!.error_message).toBeUndefined();

    deleteTask(id);
  });
});

describe("Thread archive lifecycle", () => {
  it("create → archive → verify status → delete", () => {
    const id = createThread("Archive Thread", "debug", "ws_ext", "proj_ext");
    expect(getThreadById(id)!.status).toBe("active");

    archiveThread(id);
    expect(getThreadById(id)!.status).toBe("archived");

    deleteThread(id);
    expect(getThreadById(id)).toBeUndefined();
  });
});

describe("Thread messages lifecycle", () => {
  it("messages are created and deleted with thread", () => {
    const threadId = createThread(
      "Msg Thread",
      "freeform",
      "ws_ext",
      "proj_ext",
    );
    createUserMessage(threadId, "Hello");
    createAssistantMessage(threadId, "Hi there");

    expect(getMessagesByThread(threadId)).toHaveLength(2);
    expect(getThreadById(threadId)!.messageCount).toBe(2);

    deleteThread(threadId);
    expect(getMessagesByThread(threadId)).toHaveLength(0);
  });
});

describe("Sprint start + complete lifecycle", () => {
  it("create → start → complete → delete", () => {
    const taskId = createTask({
      title: "Sprint Task",
      description: "d",
      priority: "medium",
      projectId: "proj_ext",
      workspaceId: "ws_ext",
    });

    const id = createSprint({
      name: "Ext Sprint",
      goal: "Test start/complete",
      workspaceId: "ws_ext",
      projectId: "proj_ext",
      taskIds: [taskId],
      startDate: "2025-06-01",
      endDate: "2025-06-14",
    }).id;

    expect(getSprintById(id)!.status).toBe("planning");

    startSprint(id);
    expect(getSprintById(id)!.status).toBe("active");

    completeSprint(id);
    expect(getSprintById(id)!.status).toBe("completed");

    deleteSprint(id);
    expect(getSprintById(id)).toBeUndefined();
    deleteTask(taskId);
  });
});

describe("Flow run + approve/reject lifecycle", () => {
  it("trigger run → approve", () => {
    const flowId = createFlow({
      name: "Approvable Flow",
      description: "d",
      projectId: "proj_ext",
      workspaceId: "ws_ext",
    });

    const runId = triggerFlowRun(flowId);
    const runs = getFlowRunsByFlowId(flowId);
    expect(runs).toHaveLength(1);
    expect(runs[0].status).toBe("running");
    expect(getFlowById(flowId)!.total_runs).toBe(1);

    approveFlowRun(runId);
    expect(getFlowRunsByFlowId(flowId)[0].status).toBe("approved");

    deleteFlow(flowId);
  });

  it("trigger run → reject", () => {
    const flowId = createFlow({
      name: "Rejectable Flow",
      description: "d",
      projectId: "proj_ext2",
      workspaceId: "ws_ext",
    });

    const runId = triggerFlowRun(flowId);
    rejectFlowRun(runId, "Not ready");
    expect(getFlowRunsByFlowId(flowId)[0].status).toBe("rejected");

    deleteFlow(flowId);
  });

  it("deleting flow removes its runs", () => {
    const flowId = createFlow({
      name: "Deletable Flow",
      description: "d",
      projectId: "proj_ext3",
      workspaceId: "ws_ext",
    });

    triggerFlowRun(flowId);
    triggerFlowRun(flowId);
    expect(getFlowRunsByFlowId(flowId)).toHaveLength(2);

    deleteFlow(flowId);
    expect(getFlowById(flowId)).toBeUndefined();
    expect(getFlowRunsByFlowId(flowId)).toHaveLength(0);
  });
});
