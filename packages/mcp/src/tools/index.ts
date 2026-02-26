import type { ToolDefinition } from "../types.js";
import { ping } from "./ping.js";

/**
 * All registered tools.
 * Add new tool imports here to make them available to the MCP server.
 */
export const allTools: ToolDefinition[] = [ping];
