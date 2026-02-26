import { describe, it, expect, vi } from "vitest";
import {
  createIdea,
  listIdeas,
  getIdea,
  createProposal,
  submitProposal,
  approveProposal,
  rejectProposal,
  startElaboration,
  answerElaboration,
  getWorkflow,
} from "../tools/sdlc.js";
import type { DaemonClient } from "../types.js";

function mockClient(overrides: Partial<DaemonClient> = {}): DaemonClient {
  return {
    get: vi.fn().mockResolvedValue({}),
    post: vi.fn().mockResolvedValue({}),
    patch: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
    ...overrides,
  };
}

// ── Ideas ───────────────────────────────────────────────────────────────

describe("fennec_create_idea", () => {
  it("has correct metadata", () => {
    expect(createIdea.name).toBe("fennec_create_idea");
    expect(createIdea.description).toContain("idea");
    expect(createIdea.inputSchema.projectId).toBeDefined();
    expect(createIdea.inputSchema.title).toBeDefined();
  });

  it("creates idea with required fields", async () => {
    const created = { id: "i1", projectId: "p1", title: "New feature", status: "open" };
    const client = mockClient({
      post: vi.fn().mockResolvedValue(created),
    });

    const result = await createIdea.handler(
      { projectId: "p1", title: "New feature" },
      client,
    );

    expect(client.post).toHaveBeenCalledWith("/api/ideas", {
      projectId: "p1",
      title: "New feature",
    });

    const parsed = JSON.parse(result) as typeof created;
    expect(parsed.id).toBe("i1");
    expect(parsed.title).toBe("New feature");
  });

  it("passes optional content when provided", async () => {
    const client = mockClient({
      post: vi.fn().mockResolvedValue({ id: "i2" }),
    });

    await createIdea.handler(
      { projectId: "p1", title: "Idea", content: "Detailed description" },
      client,
    );

    expect(client.post).toHaveBeenCalledWith("/api/ideas", {
      projectId: "p1",
      title: "Idea",
      content: "Detailed description",
    });
  });
});

describe("fennec_list_ideas", () => {
  it("has correct metadata", () => {
    expect(listIdeas.name).toBe("fennec_list_ideas");
    expect(listIdeas.description).toContain("List");
  });

  it("lists all ideas without filters", async () => {
    const ideas = [{ id: "i1" }, { id: "i2" }];
    const client = mockClient({
      get: vi.fn().mockResolvedValue(ideas),
    });

    const result = await listIdeas.handler({}, client);
    expect(client.get).toHaveBeenCalledWith("/api/ideas");

    const parsed = JSON.parse(result) as unknown[];
    expect(parsed).toHaveLength(2);
  });

  it("applies projectId filter", async () => {
    const client = mockClient({
      get: vi.fn().mockResolvedValue([]),
    });

    await listIdeas.handler({ projectId: "p1" }, client);
    expect(client.get).toHaveBeenCalledWith("/api/ideas?projectId=p1");
  });

  it("applies status filter", async () => {
    const client = mockClient({
      get: vi.fn().mockResolvedValue([]),
    });

    await listIdeas.handler({ status: "open" }, client);
    expect(client.get).toHaveBeenCalledWith("/api/ideas?status=open");
  });

  it("applies multiple filters", async () => {
    const client = mockClient({
      get: vi.fn().mockResolvedValue([]),
    });

    await listIdeas.handler({ projectId: "p1", status: "elaborating" }, client);
    expect(client.get).toHaveBeenCalledWith(
      "/api/ideas?projectId=p1&status=elaborating",
    );
  });
});

describe("fennec_get_idea", () => {
  it("has correct metadata", () => {
    expect(getIdea.name).toBe("fennec_get_idea");
    expect(getIdea.inputSchema.ideaId).toBeDefined();
  });

  it("fetches idea by id", async () => {
    const idea = { id: "i1", title: "My idea", status: "open", elaboration: null };
    const client = mockClient({
      get: vi.fn().mockResolvedValue(idea),
    });

    const result = await getIdea.handler({ ideaId: "i1" }, client);
    expect(client.get).toHaveBeenCalledWith("/api/ideas/i1");

    const parsed = JSON.parse(result) as typeof idea;
    expect(parsed.id).toBe("i1");
    expect(parsed.title).toBe("My idea");
  });
});

// ── Proposals ───────────────────────────────────────────────────────────

describe("fennec_create_proposal", () => {
  it("has correct metadata", () => {
    expect(createProposal.name).toBe("fennec_create_proposal");
    expect(createProposal.description).toContain("proposal");
    expect(createProposal.inputSchema.projectId).toBeDefined();
    expect(createProposal.inputSchema.title).toBeDefined();
  });

  it("creates proposal with required fields", async () => {
    const created = { id: "pr1", projectId: "p1", title: "Add auth", status: "draft" };
    const client = mockClient({
      post: vi.fn().mockResolvedValue(created),
    });

    const result = await createProposal.handler(
      { projectId: "p1", title: "Add auth" },
      client,
    );

    expect(client.post).toHaveBeenCalledWith("/api/proposals", {
      projectId: "p1",
      title: "Add auth",
    });

    const parsed = JSON.parse(result) as typeof created;
    expect(parsed.id).toBe("pr1");
  });

  it("passes optional fields when provided", async () => {
    const client = mockClient({
      post: vi.fn().mockResolvedValue({ id: "pr2" }),
    });

    await createProposal.handler(
      { projectId: "p1", title: "Prop", description: "Desc", ideaId: "i1" },
      client,
    );

    expect(client.post).toHaveBeenCalledWith("/api/proposals", {
      projectId: "p1",
      title: "Prop",
      description: "Desc",
      ideaId: "i1",
    });
  });
});

describe("fennec_submit_proposal", () => {
  it("has correct metadata", () => {
    expect(submitProposal.name).toBe("fennec_submit_proposal");
    expect(submitProposal.inputSchema.proposalId).toBeDefined();
  });

  it("submits proposal for review", async () => {
    const submitted = { id: "pr1", status: "pending" };
    const client = mockClient({
      post: vi.fn().mockResolvedValue(submitted),
    });

    const result = await submitProposal.handler({ proposalId: "pr1" }, client);
    expect(client.post).toHaveBeenCalledWith("/api/proposals/pr1/submit");

    const parsed = JSON.parse(result) as typeof submitted;
    expect(parsed.status).toBe("pending");
  });
});

describe("fennec_approve_proposal", () => {
  it("has correct metadata", () => {
    expect(approveProposal.name).toBe("fennec_approve_proposal");
    expect(approveProposal.inputSchema.proposalId).toBeDefined();
  });

  it("approves proposal without note", async () => {
    const approved = { id: "pr1", status: "approved" };
    const client = mockClient({
      post: vi.fn().mockResolvedValue(approved),
    });

    const result = await approveProposal.handler({ proposalId: "pr1" }, client);
    expect(client.post).toHaveBeenCalledWith("/api/proposals/pr1/approve", {});

    const parsed = JSON.parse(result) as typeof approved;
    expect(parsed.status).toBe("approved");
  });

  it("approves proposal with review note", async () => {
    const client = mockClient({
      post: vi.fn().mockResolvedValue({ id: "pr1", status: "approved" }),
    });

    await approveProposal.handler(
      { proposalId: "pr1", reviewNote: "Looks good" },
      client,
    );

    expect(client.post).toHaveBeenCalledWith("/api/proposals/pr1/approve", {
      reviewNote: "Looks good",
    });
  });
});

describe("fennec_reject_proposal", () => {
  it("has correct metadata", () => {
    expect(rejectProposal.name).toBe("fennec_reject_proposal");
    expect(rejectProposal.inputSchema.proposalId).toBeDefined();
    expect(rejectProposal.inputSchema.reviewNote).toBeDefined();
  });

  it("rejects proposal with review note", async () => {
    const rejected = { id: "pr1", status: "rejected" };
    const client = mockClient({
      post: vi.fn().mockResolvedValue(rejected),
    });

    const result = await rejectProposal.handler(
      { proposalId: "pr1", reviewNote: "Needs more detail" },
      client,
    );

    expect(client.post).toHaveBeenCalledWith("/api/proposals/pr1/reject", {
      reviewNote: "Needs more detail",
    });

    const parsed = JSON.parse(result) as typeof rejected;
    expect(parsed.status).toBe("rejected");
  });
});

// ── Elaboration ─────────────────────────────────────────────────────────

describe("fennec_start_elaboration", () => {
  it("has correct metadata", () => {
    expect(startElaboration.name).toBe("fennec_start_elaboration");
    expect(startElaboration.inputSchema.ideaId).toBeDefined();
    expect(startElaboration.inputSchema.depth).toBeDefined();
    expect(startElaboration.inputSchema.questions).toBeDefined();
  });

  it("starts elaboration with questions", async () => {
    const round = { id: "r1", status: "active" };
    const client = mockClient({
      post: vi.fn().mockResolvedValue(round),
    });

    const questions = [
      {
        text: "What auth method?",
        category: "functional",
        options: [
          { id: "jwt", label: "JWT" },
          { id: "session", label: "Session" },
        ],
      },
    ];

    const result = await startElaboration.handler(
      { ideaId: "i1", depth: "standard", questions },
      client,
    );

    expect(client.post).toHaveBeenCalledWith("/api/ideas/i1/elaborate", {
      depth: "standard",
      questions,
    });

    const parsed = JSON.parse(result) as typeof round;
    expect(parsed.id).toBe("r1");
  });
});

describe("fennec_answer_elaboration", () => {
  it("has correct metadata", () => {
    expect(answerElaboration.name).toBe("fennec_answer_elaboration");
    expect(answerElaboration.inputSchema.ideaId).toBeDefined();
    expect(answerElaboration.inputSchema.roundId).toBeDefined();
    expect(answerElaboration.inputSchema.answers).toBeDefined();
  });

  it("submits answers for elaboration round", async () => {
    const answered = { roundId: "r1", status: "answered" };
    const client = mockClient({
      post: vi.fn().mockResolvedValue(answered),
    });

    const answers = [
      { questionId: "q1", selectedOption: "jwt" },
      { questionId: "q2", customText: "We need RBAC" },
    ];

    const result = await answerElaboration.handler(
      { ideaId: "i1", roundId: "r1", answers },
      client,
    );

    expect(client.post).toHaveBeenCalledWith(
      "/api/ideas/i1/elaboration/r1/answer",
      { answers },
    );

    const parsed = JSON.parse(result) as typeof answered;
    expect(parsed.roundId).toBe("r1");
  });
});

// ── Workflows ───────────────────────────────────────────────────────────

describe("fennec_get_workflow", () => {
  it("has correct metadata", () => {
    expect(getWorkflow.name).toBe("fennec_get_workflow");
    expect(getWorkflow.inputSchema.taskId).toBeDefined();
    expect(getWorkflow.inputSchema.workflowId).toBeDefined();
  });

  it("returns error when neither taskId nor workflowId provided", async () => {
    const client = mockClient();

    const result = await getWorkflow.handler({}, client);
    const parsed = JSON.parse(result) as { error: string };
    expect(parsed.error).toContain("required");
    expect(client.get).not.toHaveBeenCalled();
  });

  it("fetches workflow by workflowId", async () => {
    const workflow = { id: "w1", type: "full", currentStep: "execute" };
    const client = mockClient({
      get: vi.fn().mockResolvedValue(workflow),
    });

    const result = await getWorkflow.handler({ workflowId: "w1" }, client);
    expect(client.get).toHaveBeenCalledWith("/api/workflows/w1");

    const parsed = JSON.parse(result) as typeof workflow;
    expect(parsed.id).toBe("w1");
    expect(parsed.type).toBe("full");
  });

  it("fetches workflow by taskId", async () => {
    const workflow = { id: "w2", taskId: "t1", type: "light" };
    const client = mockClient({
      get: vi.fn().mockResolvedValue(workflow),
    });

    const result = await getWorkflow.handler({ taskId: "t1" }, client);
    expect(client.get).toHaveBeenCalledWith("/api/workflows/task/t1");

    const parsed = JSON.parse(result) as typeof workflow;
    expect(parsed.taskId).toBe("t1");
  });

  it("prefers workflowId over taskId when both provided", async () => {
    const client = mockClient({
      get: vi.fn().mockResolvedValue({ id: "w1" }),
    });

    await getWorkflow.handler({ workflowId: "w1", taskId: "t1" }, client);
    expect(client.get).toHaveBeenCalledWith("/api/workflows/w1");
  });
});
