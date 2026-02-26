import type { ToolDefinition } from "../types.js";
import { ping } from "./ping.js";
import { listProjects, getProject, scanProject } from "./projects.js";
import { createTask, listTasks, updateTask, getDependencies } from "./tasks.js";

/**
 * All registered tools.
 * Add new tool imports here to make them available to the MCP server.
 */
export const allTools: ToolDefinition[] = [
  ping,
  listProjects,
  getProject,
  scanProject,
  createTask,
  listTasks,
  updateTask,
  getDependencies,
];
