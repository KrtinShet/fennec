import { z } from "zod";
import type { ToolDefinition } from "../types.js";

export const listProjects: ToolDefinition<Record<string, never>> = {
  name: "fennec_list_projects",
  description:
    "List all registered Fennec projects with their name, path, and metadata",
  inputSchema: {},
  async handler(_args, client) {
    const projects = await client.get("/api/projects");
    return JSON.stringify(projects, null, 2);
  },
};

export const getProject: ToolDefinition<{ projectId: z.ZodString }> = {
  name: "fennec_get_project",
  description:
    "Get full details for a specific Fennec project including scan metadata and configuration",
  inputSchema: {
    projectId: z.string().describe("The project ID to retrieve"),
  },
  async handler(args, client) {
    const projectId = args.projectId as string;
    const project = await client.get(`/api/projects/${projectId}`);
    return JSON.stringify(project, null, 2);
  },
};

export const scanProject: ToolDefinition<{ projectId: z.ZodString }> = {
  name: "fennec_scan_project",
  description:
    "Trigger a deep scan of a project's repository to detect tech stack, frameworks, configuration files, and CLAUDE.md. Returns scan results.",
  inputSchema: {
    projectId: z
      .string()
      .describe("The project ID to scan"),
  },
  async handler(args, client) {
    const projectId = args.projectId as string;
    const result = await client.post(`/api/projects/${projectId}/scan`);
    return JSON.stringify(result, null, 2);
  },
};
