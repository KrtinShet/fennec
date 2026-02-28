import type { ToolDefinition } from "../types.js";
import { ping } from "./ping.js";
import { listProjects, getProject, scanProject, onboardProject } from "./projects.js";
import { createTask, listTasks, updateTask, getDependencies } from "./tasks.js";
import { executeTask, getAgentStatus, sendToAgent, killAgent } from "./agents.js";
import { searchKnowledge, logDecision, getDecisions } from "./knowledge.js";
import { reportStatus, getActivity } from "./status.js";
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
} from "./sdlc.js";
import { createTaskGroup, listTaskGroups, addTaskToGroup, executeTaskGroup } from "./task-groups.js";

/**
 * All registered tools.
 * Add new tool imports here to make them available to the MCP server.
 */
export const allTools: ToolDefinition[] = [
  ping,
  listProjects,
  getProject,
  scanProject,
  onboardProject,
  createTask,
  listTasks,
  updateTask,
  getDependencies,
  executeTask,
  getAgentStatus,
  sendToAgent,
  killAgent,
  searchKnowledge,
  logDecision,
  getDecisions,
  reportStatus,
  getActivity,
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
  createTaskGroup,
  listTaskGroups,
  addTaskToGroup,
  executeTaskGroup,
];
