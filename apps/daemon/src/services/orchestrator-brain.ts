/**
 * OrchestratorBrain — LLM-driven adaptive decision-making for mission orchestration.
 *
 * Uses `claude --print` (single-turn reasoning, no agent spawn) to analyze
 * mission state and make structured decisions on failures, interventions,
 * and follow-up task creation.
 */

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import pino from "pino";
import type { Logger } from "../logger.js";

const execFileAsync = promisify(execFile);

// ── Decision types ─────────────────────────────────────

export type DecisionAction = "retry" | "skip" | "replan" | "escalate" | "create_followup" | "pause";

export interface OrchestratorDecision {
  action: DecisionAction;
  reason: string;
  modifiedTasks?: Array<{
    id?: string;
    title: string;
    description: string;
    priority: "low" | "medium" | "high";
    fileScope?: string[];
    insertAt?: "current_milestone" | "next_milestone" | "end";
  }>;
  contextInjection?: string;
}

// ── Mission context (input to brain) ───────────────────

export interface MissionContext {
  missionId: string;
  intent: string;
  strategy: string;
  milestones: Array<{
    index: number;
    title: string;
    status: string;
    taskIds: string[];
  }>;
  tasks: Array<{
    id: string;
    title: string;
    description: string | null;
    status: string;
    priority: string;
  }>;
  recentEvents: Array<{
    type: string;
    payload: Record<string, unknown>;
    createdAt: Date;
  }>;
  failedTask?: {
    id: string;
    title: string;
    description: string | null;
    error?: string;
  };
  intervention?: {
    type: "direction_change" | "add_scope" | "remove_scope" | "reprioritize";
    description: string;
  };
}

// ── Dependencies ───────────────────────────────────────

export interface OrchestratorBrainDeps {
  model?: string;
  maxRetries?: number;
  log?: Logger;
}

// ── Valid actions set ──────────────────────────────────

const VALID_ACTIONS = new Set<DecisionAction>([
  "retry",
  "skip",
  "replan",
  "escalate",
  "create_followup",
  "pause",
]);

// ── OrchestratorBrain ──────────────────────────────────

export class OrchestratorBrain {
  private model: string;
  private maxRetries: number;
  private taskRetryCount = new Map<string, number>();
  private log: Logger;

  constructor(deps?: OrchestratorBrainDeps) {
    this.model = deps?.model ?? "sonnet";
    this.maxRetries = deps?.maxRetries ?? 2;
    this.log = deps?.log ?? pino({ name: "orchestrator-brain", level: "info" });
  }

  /**
   * Core decision method. Builds a prompt from mission context,
   * calls Claude for a structured JSON decision, validates and returns it.
   * Falls back to "escalate" if anything goes wrong.
   */
  async decide(context: MissionContext): Promise<OrchestratorDecision> {
    this.log.info(
      {
        missionId: context.missionId,
        taskCount: context.tasks.length,
        milestoneCount: context.milestones.length,
        hasFailedTask: !!context.failedTask,
        hasIntervention: !!context.intervention,
      },
      "Deciding on mission context",
    );

    try {
      const prompt = this.buildPrompt(context);
      this.log.debug({ promptLength: prompt.length }, "Built LLM prompt");

      const raw = await this.callClaude(prompt);
      const decision = this.parseDecision(raw);

      this.log.info(
        {
          action: decision.action,
          reason: decision.reason,
          modifiedTaskCount: decision.modifiedTasks?.length ?? 0,
          hasContextInjection: !!decision.contextInjection,
        },
        "Decision parsed successfully",
      );

      // If the brain suggests retry but we've exceeded max retries, override
      if (decision.action === "retry" && context.failedTask) {
        const retryCount = this.getRetryCount(context.failedTask.id);
        if (retryCount >= this.maxRetries) {
          this.log.warn(
            {
              failedTaskId: context.failedTask.id,
              failedTaskTitle: context.failedTask.title,
              retryCount,
              maxRetries: this.maxRetries,
            },
            "Overriding retry decision — retry limit exceeded, escalating",
          );
          return {
            action: "escalate",
            reason: `Task "${context.failedTask.title}" has already been retried ${retryCount} time(s) (max: ${this.maxRetries}). Escalating for human review.`,
            contextInjection: decision.contextInjection,
          };
        }
      }

      return decision;
    } catch (err) {
      // LLM failures must not crash the mission — fall back to escalate
      const errorMsg = err instanceof Error ? err.message : "Unknown error";
      this.log.error({ err, missionId: context.missionId }, "Failed to produce decision — falling back to escalate");
      return {
        action: "escalate",
        reason: `OrchestratorBrain failed to produce a decision: ${errorMsg}`,
      };
    }
  }

  /**
   * Convenience wrapper for task failure scenarios.
   * Checks retry count first — if exceeded, returns escalate without calling LLM.
   */
  async decideOnFailure(context: MissionContext): Promise<OrchestratorDecision> {
    // If no failed task provided, delegate to generic decide
    if (!context.failedTask) {
      this.log.debug({ missionId: context.missionId }, "decideOnFailure called without failedTask — delegating to generic decide");
      return this.decide(context);
    }

    const retryCount = this.getRetryCount(context.failedTask.id);
    this.log.info(
      {
        missionId: context.missionId,
        failedTaskId: context.failedTask.id,
        failedTaskTitle: context.failedTask.title,
        retryCount,
        maxRetries: this.maxRetries,
        hasError: !!context.failedTask.error,
      },
      "Deciding on task failure",
    );

    // Pre-check: if retries exhausted, skip LLM call entirely
    if (retryCount >= this.maxRetries) {
      this.log.warn(
        {
          failedTaskId: context.failedTask.id,
          failedTaskTitle: context.failedTask.title,
          retryCount,
          maxRetries: this.maxRetries,
        },
        "Retries exhausted — escalating without LLM call",
      );
      return {
        action: "escalate",
        reason: `Task "${context.failedTask.title}" has failed ${retryCount + 1} time(s) and exhausted all ${this.maxRetries} retry attempt(s). Human intervention required.`,
      };
    }

    // Ensure the context includes failure-specific framing
    const enhancedContext: MissionContext = {
      ...context,
      // Reinforce the failure context (already present via failedTask, but
      // add a recent event entry if the caller didn't include one)
      recentEvents: [
        ...context.recentEvents,
        {
          type: "task_failed",
          payload: {
            taskId: context.failedTask.id,
            error: context.failedTask.error ?? "Unknown error",
          },
          createdAt: new Date(),
        },
      ],
    };

    return this.decide(enhancedContext);
  }

  /**
   * Convenience wrapper for user intervention scenarios.
   * Ensures intervention details are properly framed in the context.
   */
  async decideOnIntervention(context: MissionContext): Promise<OrchestratorDecision> {
    if (!context.intervention) {
      this.log.debug({ missionId: context.missionId }, "decideOnIntervention called without intervention — delegating to generic decide");
      return this.decide(context);
    }

    this.log.info(
      {
        missionId: context.missionId,
        interventionType: context.intervention.type,
        interventionDescription: context.intervention.description.slice(0, 200),
      },
      "Deciding on user intervention",
    );

    // Add an intervention event to the recent events for LLM awareness
    const enhancedContext: MissionContext = {
      ...context,
      recentEvents: [
        ...context.recentEvents,
        {
          type: "intervention",
          payload: {
            interventionType: context.intervention.type,
            description: context.intervention.description,
          },
          createdAt: new Date(),
        },
      ],
    };

    return this.decide(enhancedContext);
  }

  /**
   * Record a retry attempt for a task. Called by the mission engine
   * when it actually dispatches a retry.
   */
  recordRetry(taskId: string): void {
    const current = this.taskRetryCount.get(taskId) ?? 0;
    const next = current + 1;
    this.taskRetryCount.set(taskId, next);
    this.log.info({ taskId, retryCount: next, maxRetries: this.maxRetries }, "Recorded retry attempt");
  }

  /**
   * Get the current retry count for a task.
   */
  getRetryCount(taskId: string): number {
    return this.taskRetryCount.get(taskId) ?? 0;
  }

  // ── Private: prompt construction ─────────────────────

  private buildPrompt(context: MissionContext): string {
    const parts: string[] = [];

    parts.push(`You are an AI orchestrator managing a multi-task mission. Your job is to analyze the current mission state and decide the best course of action.`);
    parts.push("");

    // Mission overview
    parts.push("## Mission");
    parts.push(`- **ID**: ${context.missionId}`);
    parts.push(`- **Intent**: ${context.intent}`);
    parts.push(`- **Strategy**: ${context.strategy}`);
    parts.push("");

    // Milestones
    parts.push("## Milestones");
    if (context.milestones.length === 0) {
      parts.push("No milestones defined.");
    } else {
      for (const m of context.milestones) {
        parts.push(`- Milestone ${m.index}: "${m.title}" [${m.status}] — ${m.taskIds.length} task(s)`);
      }
    }
    parts.push("");

    // Tasks
    parts.push("## Tasks");
    if (context.tasks.length === 0) {
      parts.push("No tasks in mission.");
    } else {
      for (const t of context.tasks) {
        const desc = t.description ? ` — ${t.description.slice(0, 120)}` : "";
        parts.push(`- [${t.status}] ${t.id}: "${t.title}" (${t.priority})${desc}`);
      }
    }
    parts.push("");

    // Recent events
    parts.push("## Recent Events");
    if (context.recentEvents.length === 0) {
      parts.push("No recent events.");
    } else {
      const eventsToShow = context.recentEvents.slice(-10);
      for (const e of eventsToShow) {
        const payloadStr = JSON.stringify(e.payload).slice(0, 200);
        parts.push(`- [${e.type}] ${payloadStr} (${e.createdAt.toISOString()})`);
      }
    }
    parts.push("");

    // Failed task details (if applicable)
    if (context.failedTask) {
      const retryCount = this.getRetryCount(context.failedTask.id);
      parts.push("## Failed Task");
      parts.push(`- **ID**: ${context.failedTask.id}`);
      parts.push(`- **Title**: ${context.failedTask.title}`);
      if (context.failedTask.description) {
        parts.push(`- **Description**: ${context.failedTask.description.slice(0, 500)}`);
      }
      if (context.failedTask.error) {
        parts.push(`- **Error**: ${context.failedTask.error.slice(0, 1000)}`);
      }
      parts.push(`- **Retry count**: ${retryCount}/${this.maxRetries}`);
      if (retryCount >= this.maxRetries) {
        parts.push(`- **NOTE**: Retry limit reached. Do NOT suggest "retry" as an action.`);
      }
      parts.push("");
    }

    // User intervention details (if applicable)
    if (context.intervention) {
      parts.push("## User Intervention");
      parts.push(`- **Type**: ${context.intervention.type}`);
      parts.push(`- **Description**: ${context.intervention.description}`);
      parts.push("");
    }

    // Available actions
    parts.push("## Available Actions");
    parts.push(`- **retry**: Re-run the failed task, optionally with modified context/guidance injected into the agent's prompt. Use when the failure seems transient or fixable with better instructions.${context.failedTask && this.getRetryCount(context.failedTask.id) >= this.maxRetries ? " (UNAVAILABLE: retry limit reached)" : ""}`);
    parts.push(`- **skip**: Skip the failed task and continue with the rest of the milestone. Use when the task is non-critical and the mission can proceed without it.`);
    parts.push(`- **replan**: The current plan needs restructuring. Provide modifiedTasks with new or changed tasks. Use when the failure reveals a fundamental planning issue.`);
    parts.push(`- **escalate**: The situation requires human intervention. Use when the problem is ambiguous, risky, or beyond automated recovery.`);
    parts.push(`- **create_followup**: Create additional tasks to address the issue. Use when the original task partially succeeded but left work undone.`);
    parts.push(`- **pause**: Pause the mission until the user reviews. Use when continuing could cause cascading failures.`);
    parts.push("");

    // Response format
    parts.push("## Response Format");
    parts.push("Respond with ONLY a valid JSON object (no markdown code blocks, no explanation text):");
    parts.push(`{`);
    parts.push(`  "action": "retry|skip|replan|escalate|create_followup|pause",`);
    parts.push(`  "reason": "Clear explanation of why this action was chosen",`);
    parts.push(`  "modifiedTasks": [  // optional, for replan/create_followup`);
    parts.push(`    {`);
    parts.push(`      "id": "existing-task-id",  // optional, omit for new tasks`);
    parts.push(`      "title": "Task title",`);
    parts.push(`      "description": "What the task should accomplish",`);
    parts.push(`      "priority": "low|medium|high",`);
    parts.push(`      "fileScope": ["path/to/scope/"],  // optional`);
    parts.push(`      "insertAt": "current_milestone|next_milestone|end"  // optional, default: end`);
    parts.push(`    }`);
    parts.push(`  ],`);
    parts.push(`  "contextInjection": "Optional guidance to inject into the next agent's prompt"`);
    parts.push(`}`);

    return parts.join("\n");
  }

  // ── Private: parse LLM response ─────────────────────

  private parseDecision(raw: string): OrchestratorDecision {
    this.log.debug({ rawLength: raw.length }, "Parsing LLM decision response");

    // claude --print --output-format json returns a JSON array of content blocks
    let text = raw.trim();

    // Try parsing as JSON array first (claude output format)
    try {
      const parsed = JSON.parse(text) as unknown;
      if (Array.isArray(parsed)) {
        // Find text block in the content blocks array
        const textBlock = (parsed as Array<Record<string, unknown>>).find(
          (b) => b["type"] === "text",
        );
        if (textBlock && typeof textBlock === "object" && "text" in textBlock) {
          text = (textBlock as { text: string }).text;
          this.log.debug("Extracted text from JSON array content blocks");
        }
      }
    } catch {
      // Not a JSON array wrapper, use raw text
    }

    // Try to extract JSON from markdown code blocks
    const jsonMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
    if (jsonMatch?.[1]) {
      text = jsonMatch[1];
      this.log.debug("Extracted JSON from markdown code block");
    }

    // Try to extract a JSON object if text has surrounding content
    if (!text.trim().startsWith("{")) {
      const objMatch = /(\{[\s\S]*\})/.exec(text);
      if (objMatch?.[1]) {
        text = objMatch[1];
        this.log.debug("Extracted JSON object from surrounding text");
      }
    }

    let decision: Record<string, unknown>;
    try {
      decision = JSON.parse(text) as Record<string, unknown>;
      this.log.debug("JSON parsed successfully");
    } catch (err) {
      this.log.error(
        { err, rawExcerpt: raw.slice(0, 500) },
        "Failed to parse LLM response as JSON",
      );
      throw err;
    }

    // Validate action
    const action = decision["action"];
    if (typeof action !== "string" || !VALID_ACTIONS.has(action as DecisionAction)) {
      this.log.error({ action, rawExcerpt: raw.slice(0, 500) }, "Invalid action in LLM response");
      throw new Error(`Invalid action: ${String(action)}`);
    }

    // Validate reason
    const reason = decision["reason"];
    if (!reason || typeof reason !== "string" || reason.trim().length === 0) {
      this.log.error({ rawExcerpt: raw.slice(0, 500) }, "Missing or invalid reason in LLM response");
      throw new Error("Missing or invalid reason");
    }

    // Validate optional modifiedTasks
    let modifiedTasks: OrchestratorDecision["modifiedTasks"];
    const rawTasks = decision["modifiedTasks"];
    if (rawTasks !== undefined && rawTasks !== null) {
      if (!Array.isArray(rawTasks)) {
        this.log.error({ modifiedTasksType: typeof rawTasks }, "modifiedTasks is not an array");
        throw new Error("modifiedTasks must be an array");
      }
      modifiedTasks = (rawTasks as Array<Record<string, unknown>>).map((t) => {
        if (typeof t["title"] !== "string" || typeof t["description"] !== "string") {
          throw new Error("Each modifiedTask must have title and description strings");
        }
        const priority = (t["priority"] as string) ?? "medium";
        const validPriorities = new Set(["low", "medium", "high"]);
        if (!validPriorities.has(priority)) {
          throw new Error(`Invalid priority: ${priority}`);
        }
        return {
          id: typeof t["id"] === "string" ? t["id"] : undefined,
          title: t["title"] as string,
          description: t["description"] as string,
          priority: priority as "low" | "medium" | "high",
          fileScope: Array.isArray(t["fileScope"])
            ? (t["fileScope"] as string[])
            : undefined,
          insertAt: typeof t["insertAt"] === "string"
            ? (t["insertAt"] as "current_milestone" | "next_milestone" | "end")
            : undefined,
        };
      });
      this.log.debug(
        { modifiedTaskCount: modifiedTasks.length, titles: modifiedTasks.map((t) => t.title) },
        "Parsed follow-up / modified tasks",
      );
    }

    // Validate optional contextInjection
    const contextInjection = decision["contextInjection"];
    const contextStr = typeof contextInjection === "string" && contextInjection.trim().length > 0
      ? contextInjection
      : undefined;

    return {
      action: action as DecisionAction,
      reason: reason as string,
      modifiedTasks,
      contextInjection: contextStr,
    };
  }

  // ── Private: call Claude CLI ─────────────────────────

  private async callClaude(prompt: string): Promise<string> {
    const env = { ...process.env };

    // Strip CLAUDECODE env vars that interfere with child claude process
    for (const key of Object.keys(env)) {
      if (key === "CLAUDECODE" || key.startsWith("CLAUDE_CODE_")) {
        delete env[key];
      }
    }

    const args = ["--print", "--model", this.model, "--output-format", "json", "-p", prompt];
    const timeout = 60_000;

    this.log.info(
      { model: this.model, promptLength: prompt.length, timeout },
      "Invoking Claude CLI",
    );

    const start = Date.now();
    try {
      const { stdout } = await execFileAsync("claude", args, {
        timeout,
        env,
        maxBuffer: 1024 * 1024,
      });

      const duration = Date.now() - start;
      this.log.info(
        { responseLength: stdout.length, duration },
        "Claude CLI responded",
      );

      return stdout;
    } catch (err) {
      const duration = Date.now() - start;
      this.log.error(
        { err, duration, model: this.model },
        "Claude CLI invocation failed",
      );
      throw err;
    }
  }
}
