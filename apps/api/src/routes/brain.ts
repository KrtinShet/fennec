import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import {
  decomposeMission,
  insertProposalMessage,
  approveProposals,
  reviewTaskOutput,
} from "../services/brain-agent";

const brainRoutes = new Hono<AuthEnv>();

// POST /threads/:threadId/decompose
brainRoutes.post("/threads/:threadId/decompose", async (c) => {
  try {
    const { threadId } = c.req.param();
    const body = await c.req.json();
    const { mission, projectContext, repoStructure, techStack, depth } = body;

    const db = getDb();

    // Decompose mission into task proposals
    const proposals = await decomposeMission({
      db,
      threadId,
      mission,
      projectContext,
      repoStructure,
      techStack,
      depth,
    });

    // Save proposals as a thread message
    await insertProposalMessage({
      db,
      threadId,
      proposals,
    });

    return c.json({ data: proposals });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// POST /threads/:threadId/approve-proposals
brainRoutes.post("/threads/:threadId/approve-proposals", async (c) => {
  try {
    const { threadId } = c.req.param();
    const body = await c.req.json();
    const { workspaceId, projectId, proposals } = body;

    const db = getDb();

    // Convert approved proposals into task records
    const tasks = await approveProposals({
      db,
      threadId,
      workspaceId,
      projectId,
      proposals,
    });

    return c.json({ data: tasks });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// POST /tasks/:taskId/review
brainRoutes.post("/tasks/:taskId/review", async (c) => {
  try {
    const { taskId } = c.req.param();
    const body = await c.req.json();
    const { agentOutput } = body;

    const db = getDb();

    // Review task output against acceptance criteria
    const result = await reviewTaskOutput({
      db,
      taskId,
      agentOutput,
    });

    return c.json({ data: result });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { brainRoutes };
