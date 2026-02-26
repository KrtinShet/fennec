import { z } from "zod";
import type { ToolDefinition } from "../types.js";

export const reportStatus: ToolDefinition<{
  taskId: z.ZodString;
  status: z.ZodString;
  percentage: z.ZodOptional<z.ZodNumber>;
  currentStep: z.ZodOptional<z.ZodString>;
  blockers: z.ZodOptional<z.ZodArray<z.ZodString>>;
}> = {
  name: "fennec_report_status",
  description:
    "Report current progress on a task. Stores a status event with percentage, current step, and any blockers.",
  inputSchema: {
    taskId: z.string().describe("The task ID to report status for"),
    status: z.string().describe("Current status text (e.g. 'implementing', 'testing', 'blocked')"),
    percentage: z
      .number()
      .min(0)
      .max(100)
      .optional()
      .describe("Completion percentage (0-100)"),
    currentStep: z
      .string()
      .optional()
      .describe("Description of the current work step"),
    blockers: z
      .array(z.string())
      .optional()
      .describe("List of blockers preventing progress"),
  },
  async handler(args, client) {
    const taskId = args.taskId as string;
    const status = args.status as string;
    const percentage = args.percentage as number | undefined;
    const currentStep = args.currentStep as string | undefined;
    const blockers = args.blockers as string[] | undefined;

    const payload: Record<string, unknown> = {
      taskId,
      status,
    };
    if (percentage !== undefined) payload.percentage = percentage;
    if (currentStep !== undefined) payload.currentStep = currentStep;
    if (blockers !== undefined) payload.blockers = blockers;

    const event = await client.post("/api/events", {
      type: "task.status_report",
      payload,
    });

    return JSON.stringify(event, null, 2);
  },
};

export const getActivity: ToolDefinition<{
  projectId: z.ZodOptional<z.ZodString>;
  type: z.ZodOptional<z.ZodString>;
  limit: z.ZodOptional<z.ZodNumber>;
}> = {
  name: "fennec_get_activity",
  description:
    "Get recent activity events from the Fennec event log. Supports filtering by project and event type.",
  inputSchema: {
    projectId: z
      .string()
      .optional()
      .describe("Filter events by project ID"),
    type: z
      .string()
      .optional()
      .describe("Filter by event type (e.g. 'task.status_report', 'ci.failed')"),
    limit: z
      .number()
      .min(1)
      .max(200)
      .optional()
      .describe("Maximum number of events to return (default 50, max 200)"),
  },
  async handler(args, client) {
    const params = new URLSearchParams();
    if (args.projectId) params.set("projectId", args.projectId as string);
    if (args.type) params.set("type", args.type as string);
    if (args.limit) params.set("limit", String(args.limit));

    const qs = params.toString();
    const path = qs ? `/api/events?${qs}` : "/api/events";
    const events = await client.get(path);

    return JSON.stringify(events, null, 2);
  },
};
