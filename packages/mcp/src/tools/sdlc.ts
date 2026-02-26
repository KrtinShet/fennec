import { z } from "zod";
import type { ToolDefinition } from "../types.js";

// ── Ideas ───────────────────────────────────────────────────────────────

export const createIdea: ToolDefinition = {
  name: "fennec_create_idea",
  description:
    "Create a new idea in a Fennec project. Ideas capture feature requests, improvements, or bug reports before they become formal proposals.",
  inputSchema: {
    projectId: z.string().describe("ID of the project to create the idea in"),
    title: z.string().describe("Short title for the idea"),
    content: z.string().optional().describe("Detailed description of the idea"),
  },
  async handler(args, client) {
    const { projectId, title, content } = args as {
      projectId: string;
      title: string;
      content?: string;
    };

    const body: Record<string, unknown> = { projectId, title };
    if (content !== undefined) body.content = content;

    const idea = await client.post("/api/ideas", body);
    return JSON.stringify(idea, null, 2);
  },
};

export const listIdeas: ToolDefinition = {
  name: "fennec_list_ideas",
  description:
    "List ideas in Fennec. Optionally filter by projectId or status (open, elaborating, proposal_created, completed, closed).",
  inputSchema: {
    projectId: z.string().optional().describe("Filter by project ID"),
    status: z
      .string()
      .optional()
      .describe("Filter by status (open, elaborating, proposal_created, completed, closed)"),
  },
  async handler(args, client) {
    const { projectId, status } = args as {
      projectId?: string;
      status?: string;
    };

    const params = new URLSearchParams();
    if (projectId) params.set("projectId", projectId);
    if (status) params.set("status", status);

    const query = params.toString();
    const path = query ? `/api/ideas?${query}` : "/api/ideas";

    const ideas = await client.get(path);
    return JSON.stringify(ideas, null, 2);
  },
};

export const getIdea: ToolDefinition = {
  name: "fennec_get_idea",
  description:
    "Get detailed information about an idea, including its elaboration state.",
  inputSchema: {
    ideaId: z.string().describe("ID of the idea to retrieve"),
  },
  async handler(args, client) {
    const { ideaId } = args as { ideaId: string };

    const idea = await client.get(`/api/ideas/${ideaId}`);
    return JSON.stringify(idea, null, 2);
  },
};

// ── Proposals ───────────────────────────────────────────────────────────

export const createProposal: ToolDefinition = {
  name: "fennec_create_proposal",
  description:
    "Create a new proposal in a Fennec project. Proposals formalize ideas into actionable plans with documents and tasks.",
  inputSchema: {
    projectId: z.string().describe("ID of the project to create the proposal in"),
    title: z.string().describe("Proposal title"),
    description: z.string().optional().describe("Proposal description"),
    ideaId: z.string().optional().describe("ID of the idea this proposal addresses"),
  },
  async handler(args, client) {
    const { projectId, title, description, ideaId } = args as {
      projectId: string;
      title: string;
      description?: string;
      ideaId?: string;
    };

    const body: Record<string, unknown> = { projectId, title };
    if (description !== undefined) body.description = description;
    if (ideaId !== undefined) body.ideaId = ideaId;

    const proposal = await client.post("/api/proposals", body);
    return JSON.stringify(proposal, null, 2);
  },
};

export const submitProposal: ToolDefinition = {
  name: "fennec_submit_proposal",
  description:
    "Submit a proposal for review. Transitions the proposal from draft to pending approval.",
  inputSchema: {
    proposalId: z.string().describe("ID of the proposal to submit"),
  },
  async handler(args, client) {
    const { proposalId } = args as { proposalId: string };

    const result = await client.post(`/api/proposals/${proposalId}/submit`);
    return JSON.stringify(result, null, 2);
  },
};

export const approveProposal: ToolDefinition = {
  name: "fennec_approve_proposal",
  description:
    "Approve a submitted proposal. Materializes document drafts and task drafts into real entities.",
  inputSchema: {
    proposalId: z.string().describe("ID of the proposal to approve"),
    reviewNote: z.string().optional().describe("Optional reviewer note"),
  },
  async handler(args, client) {
    const { proposalId, reviewNote } = args as {
      proposalId: string;
      reviewNote?: string;
    };

    const body: Record<string, unknown> = {};
    if (reviewNote !== undefined) body.reviewNote = reviewNote;

    const result = await client.post(`/api/proposals/${proposalId}/approve`, body);
    return JSON.stringify(result, null, 2);
  },
};

export const rejectProposal: ToolDefinition = {
  name: "fennec_reject_proposal",
  description:
    "Reject a submitted proposal with a review note. The proposal returns to draft status for revision.",
  inputSchema: {
    proposalId: z.string().describe("ID of the proposal to reject"),
    reviewNote: z.string().describe("Reason for rejection (required)"),
  },
  async handler(args, client) {
    const { proposalId, reviewNote } = args as {
      proposalId: string;
      reviewNote: string;
    };

    const result = await client.post(`/api/proposals/${proposalId}/reject`, {
      reviewNote,
    });
    return JSON.stringify(result, null, 2);
  },
};

// ── Elaboration ─────────────────────────────────────────────────────────

export const startElaboration: ToolDefinition = {
  name: "fennec_start_elaboration",
  description:
    "Start an elaboration round for an idea. Creates structured questions to clarify requirements before creating a proposal.",
  inputSchema: {
    ideaId: z.string().describe("ID of the idea to elaborate"),
    depth: z
      .enum(["minimal", "standard", "comprehensive"])
      .describe("Elaboration depth level"),
    questions: z
      .array(
        z.object({
          text: z.string().describe("Question text"),
          category: z.string().describe("Question category (functional, non_functional, business_context, technical_context, user_scenario, scope)"),
          options: z.array(
            z.object({
              id: z.string().describe("Option identifier"),
              label: z.string().describe("Option label"),
            }),
          ).describe("Answer options (2-5)"),
        }),
      )
      .describe("Questions to ask (1-15 per round)"),
  },
  async handler(args, client) {
    const { ideaId, depth, questions } = args as {
      ideaId: string;
      depth: string;
      questions: Array<{
        text: string;
        category: string;
        options: Array<{ id: string; label: string }>;
      }>;
    };

    const result = await client.post(`/api/ideas/${ideaId}/elaborate`, {
      depth,
      questions,
    });
    return JSON.stringify(result, null, 2);
  },
};

export const answerElaboration: ToolDefinition = {
  name: "fennec_answer_elaboration",
  description:
    "Submit answers to elaboration questions for an idea. When all required questions are answered, the round moves to validation.",
  inputSchema: {
    ideaId: z.string().describe("ID of the idea"),
    roundId: z.string().describe("Elaboration round ID"),
    answers: z
      .array(
        z.object({
          questionId: z.string().describe("ID of the question being answered"),
          selectedOption: z
            .string()
            .optional()
            .describe("Selected option ID"),
          customText: z
            .string()
            .optional()
            .describe("Free-text answer or note"),
        }),
      )
      .describe("Answers to submit"),
  },
  async handler(args, client) {
    const { ideaId, roundId, answers } = args as {
      ideaId: string;
      roundId: string;
      answers: Array<{
        questionId: string;
        selectedOption?: string;
        customText?: string;
      }>;
    };

    const result = await client.post(
      `/api/ideas/${ideaId}/elaboration/${roundId}/answer`,
      { answers },
    );
    return JSON.stringify(result, null, 2);
  },
};

// ── Workflows ───────────────────────────────────────────────────────────

export const getWorkflow: ToolDefinition = {
  name: "fennec_get_workflow",
  description:
    "Get workflow information. Retrieve by workflowId directly, or by taskId to find the workflow associated with a task.",
  inputSchema: {
    taskId: z.string().optional().describe("Task ID to look up workflow by task"),
    workflowId: z.string().optional().describe("Direct workflow ID"),
  },
  async handler(args, client) {
    const { taskId, workflowId } = args as {
      taskId?: string;
      workflowId?: string;
    };

    if (!taskId && !workflowId) {
      return JSON.stringify({ error: "Either taskId or workflowId is required" });
    }

    const path = workflowId
      ? `/api/workflows/${workflowId}`
      : `/api/workflows/task/${taskId}`;

    const workflow = await client.get(path);
    return JSON.stringify(workflow, null, 2);
  },
};
