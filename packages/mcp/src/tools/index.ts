import type { ToolDefinition } from "../types.js";
import { ping } from "./ping.js";
import { execute } from "./execute.js";
import { executeTask, executeTaskGroup } from "./agents.js";
import { manageAgents } from "./manage-agents.js";

/**
 * All registered tools — consolidated from 31 to 5 via code-mode pattern.
 */
export const allTools: ToolDefinition[] = [
  ping,
  execute,
  executeTask,
  executeTaskGroup,
  manageAgents,
];
