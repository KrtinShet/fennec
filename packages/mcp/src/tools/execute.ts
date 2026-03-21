import { z } from "zod";
import type { ToolDefinition } from "../types.js";
import { FENNEC_API_TYPES } from "../api-types.js";
import { executeCode } from "../executor.js";

export const execute: ToolDefinition = {
  name: "fennec_execute",
  description: `Execute code against the Fennec project management API. Write an async function body that uses the \`fennec\` object. The last expression is returned as the result, or use \`return\` explicitly.

Examples:
  // List all projects
  return await fennec.projects.list();

  // Get open tasks for a project
  return await fennec.tasks.list({ projectId: "abc", status: "open" });

  // Create a task and log a decision
  const task = await fennec.tasks.create({ projectId: "abc", title: "Fix auth bug", priority: "high" });
  await fennec.decisions.log({ projectId: "abc", title: "Prioritized auth fix", rationale: "Security vulnerability" });
  return task;

  // Multi-step SDLC workflow
  const idea = await fennec.ideas.create({ projectId: "abc", title: "Add OAuth support" });
  return idea;

  // Batch operations
  const [tasks, decisions] = await Promise.all([
    fennec.tasks.list({ projectId: "abc" }),
    fennec.decisions.list({ projectId: "abc" }),
  ]);
  return { tasks, decisions };

  // Execute a task via agent pipeline
  return await fennec.tasks.execute("task-id");

  // AI-powered idea elaboration + synthesis
  const { round, summary } = await fennec.ideas.elaborateAI("idea-id");
  const { proposal } = await fennec.ideas.synthesize("idea-id");
  return { round, summary, proposal };

  // Mission orchestration
  return await fennec.missions.list({ projectId: "abc" });

  // Execute all tasks in a group
  return await fennec.taskGroups.execute("group-id");

  // Skill management
  return await fennec.skills.list({ projectId: "abc" });

  // Role management — classify a task to determine which agent role handles it
  return await fennec.roles.classify({ title: "Fix auth bug", description: "JWT token validation is broken" });

  // Route a task — get classification + execution sequence
  return await fennec.roles.route({ title: "Refactor DB layer", description: "Move to Drizzle ORM", tags: ["refactor"] });

  // Budget management
  await fennec.budgets.set("project-id", { ceilingDollars: 50, enforcement: "warn" });
  return await fennec.budgets.status("project-id");

  // Execution sessions — monitor running agents
  return await fennec.sessions.active();

  // Attention — check what needs human input
  return await fennec.attention.needsInput();

  // Timeline — see what tools an agent session used
  return await fennec.timeline.get("session-id", { limit: 50 });

  // Orchestrate — start role-routed task execution
  return await fennec.orchestrate.start("task-id");

  // Context — compile execution context for a task
  return await fennec.context.compile({ taskId: "t1", projectId: "p1", projectPath: "/path", title: "Fix bug", description: "Details..." });

  // Shell hooks — record tool execution events from agent processes
  await fennec.hooks.preTool({ sessionId: "s1", toolName: "Edit", toolInput: "file.ts" });

Available API:
${FENNEC_API_TYPES}`,
  inputSchema: {
    code: z.string().describe("Async function body using the fennec API proxy. Use 'return' to return results."),
  },
  async handler(args, client) {
    const code = args.code as string;
    return executeCode(code, client);
  },
};
