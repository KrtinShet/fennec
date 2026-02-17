import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { getContext } from "./auth.js";
import { FennecAPIClient } from "./api-client.js";
import {
  getContextTool,
  listTasksTool,
  createTaskTool,
  updateTaskTool,
  sendMessageTool,
  searchKnowledgeTool,
  createSprintTool,
  startSprintTool,
  listSprintsTool,
} from "./tools/index.js";

const ctx = getContext();
const client = new FennecAPIClient(ctx);

const server = new McpServer({
  name: "fennec",
  version: "0.1.0",
});

// fennec_get_context — workspace, project, thread info
server.tool(getContextTool.name, getContextTool.description, {}, async () => ({
  content: [
    { type: "text" as const, text: await getContextTool.handler(client, ctx) },
  ],
}));

// fennec_list_tasks — query tasks with filters
server.tool(
  listTasksTool.name,
  listTasksTool.description,
  {
    status: z.string().optional().describe("Filter by task status"),
    sprintId: z.string().optional().describe("Filter by sprint ID"),
    threadId: z.string().optional().describe("Filter by thread ID"),
  },
  async (args) => ({
    content: [
      {
        type: "text" as const,
        text: await listTasksTool.handler(client, ctx, args),
      },
    ],
  }),
);

// fennec_create_task — create single or batch tasks
server.tool(
  createTaskTool.name,
  createTaskTool.description,
  {
    tasks: z
      .union([
        z.object({
          title: z.string(),
          description: z.string().optional(),
          acceptanceCriteria: z.string().optional(),
          priority: z.enum(["low", "medium", "high", "critical"]).optional(),
          dependencies: z.array(z.string()).optional(),
          sprintId: z.string().optional(),
          type: z.string().optional(),
        }),
        z.array(
          z.object({
            title: z.string(),
            description: z.string().optional(),
            acceptanceCriteria: z.string().optional(),
            priority: z.enum(["low", "medium", "high", "critical"]).optional(),
            dependencies: z.array(z.string()).optional(),
            sprintId: z.string().optional(),
            type: z.string().optional(),
          }),
        ),
      ])
      .describe("Single task or array of tasks"),
  },
  async (args) => ({
    content: [
      {
        type: "text" as const,
        text: await createTaskTool.handler(client, ctx, args),
      },
    ],
  }),
);

// fennec_update_task — update single or batch tasks
server.tool(
  updateTaskTool.name,
  updateTaskTool.description,
  {
    updates: z
      .union([
        z.object({
          taskId: z.string(),
          status: z.string().optional(),
          priority: z.string().optional(),
          title: z.string().optional(),
          description: z.string().optional(),
          output: z.string().optional(),
        }),
        z.array(
          z.object({
            taskId: z.string(),
            status: z.string().optional(),
            priority: z.string().optional(),
            title: z.string().optional(),
            description: z.string().optional(),
            output: z.string().optional(),
          }),
        ),
      ])
      .describe("Single update or array of updates"),
  },
  async (args) => ({
    content: [
      {
        type: "text" as const,
        text: await updateTaskTool.handler(client, ctx, args),
      },
    ],
  }),
);

// fennec_send_message — post message to thread
server.tool(
  sendMessageTool.name,
  sendMessageTool.description,
  {
    content: z.string().describe("Message content"),
    threadId: z
      .string()
      .optional()
      .describe("Thread ID (defaults to current thread)"),
  },
  async (args) => ({
    content: [
      {
        type: "text" as const,
        text: await sendMessageTool.handler(client, ctx, args),
      },
    ],
  }),
);

// fennec_search_knowledge — search workspace knowledge
server.tool(
  searchKnowledgeTool.name,
  searchKnowledgeTool.description,
  {
    query: z.string().describe("Search query"),
    scope: z
      .enum(["skills", "threads", "all"])
      .optional()
      .describe("Search scope"),
  },
  async (args) => ({
    content: [
      {
        type: "text" as const,
        text: await searchKnowledgeTool.handler(client, ctx, args),
      },
    ],
  }),
);

// fennec_create_sprint — create a sprint with name, goal, and task IDs
server.tool(
  createSprintTool.name,
  createSprintTool.description,
  {
    name: z.string().describe("Sprint name"),
    goal: z.string().describe("Sprint goal"),
    description: z.string().optional().describe("Sprint description"),
    taskIds: z
      .array(z.string())
      .optional()
      .describe("Task IDs to include in the sprint"),
  },
  async (args) => ({
    content: [
      {
        type: "text" as const,
        text: await createSprintTool.handler(client, ctx, args),
      },
    ],
  }),
);

// fennec_start_sprint — start a sprint and queue root tasks
server.tool(
  startSprintTool.name,
  startSprintTool.description,
  {
    sprintId: z.string().describe("ID of the sprint to start"),
  },
  async (args) => ({
    content: [
      {
        type: "text" as const,
        text: await startSprintTool.handler(client, ctx, args),
      },
    ],
  }),
);

// fennec_list_sprints — list sprints with optional status filter
server.tool(
  listSprintsTool.name,
  listSprintsTool.description,
  {
    status: z.string().optional().describe("Filter by sprint status"),
  },
  async (args) => ({
    content: [
      {
        type: "text" as const,
        text: await listSprintsTool.handler(client, ctx, args),
      },
    ],
  }),
);

// Start server with stdio transport
const transport = new StdioServerTransport();
await server.connect(transport);
