/**
 * SkillExtractor -- learns from completed tasks to propose new skills.
 *
 * Listens for task.completed events, analyzes the task description + agent output
 * to identify reusable patterns, then proposes new skills with draft status.
 * Also tracks skill effectiveness via exponential moving average.
 */

import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

// -- Lightweight interfaces (no real class imports) --------

export interface EventBusLike {
  on(event: string, handler: (data: Record<string, unknown>) => void): void;
  emit(event: string, data: Record<string, unknown>): Promise<void>;
}

export interface SkillStoreLike {
  list(filter?: { projectId?: string }): Promise<Array<{
    id: string;
    name: string;
    tags: string[] | null;
    effectiveness: number;
    autoInvocable: boolean;
  }>>;
  create(data: {
    projectId: string | null;
    name: string;
    description: string | null;
    tags: string[];
    content: string;
    scope: "workflow" | "expertise" | "hybrid";
    autoInvocable: boolean;
    userInvocable: boolean;
    fileConstraints: string[];
    verificationCommands: string[];
    composedWith: string[];
    source: string | null;
  }): Promise<{ id: string }>;
  update(id: string, data: Record<string, unknown>): Promise<unknown>;
  getInvocations(skillId: string): Promise<Array<{ success: boolean | null }>>;
}

export interface TaskStoreLike {
  getTask(id: string): Promise<{
    id: string;
    projectId: string;
    title: string;
    description: string | null;
    status: string;
  } | null>;
}

export interface AgentSessionStoreLike {
  getSessionsByTask(taskId: string): Promise<Array<{
    id: string;
    messages: Array<{ role: string; content: string }>;
  }>>;
}

export interface SkillExtractorDeps {
  eventBus: EventBusLike;
  skillStore: SkillStoreLike;
  taskStore: TaskStoreLike;
  agentSessionStore?: AgentSessionStoreLike;
  model?: string; // default "haiku" for cost efficiency
}

export interface ProposedSkill {
  name: string;
  description: string;
  tags: string[];
  content: string;
  scope: "workflow" | "expertise" | "hybrid";
  fileConstraints: string[];
  verificationCommands: string[];
}

// -- Valid scopes set --------------------------------------

const VALID_SCOPES = new Set(["workflow", "expertise", "hybrid"]);

// -- SkillExtractor ----------------------------------------

export class SkillExtractor {
  private model: string;
  private processing = new Set<string>(); // prevent duplicate processing

  constructor(private deps: SkillExtractorDeps) {
    this.model = deps.model ?? "haiku";
  }

  /**
   * Subscribe to task.completed events to start learning from completed tasks.
   */
  start(): void {
    this.deps.eventBus.on("task.completed", (data) => {
      const taskId = data["taskId"] as string | undefined;
      if (taskId) {
        void this.onTaskCompleted(taskId);
      }
    });
  }

  /**
   * Update skill effectiveness using exponential moving average.
   *
   * EMA with alpha=0.3: new = 0.7 * old + 0.3 * (success ? 1 : 0)
   * - If effectiveness drops below 0.2, auto-disable the skill
   * - If effectiveness rises above 0.8, mark as "proven" (add tag)
   */
  async updateEffectiveness(skillId: string, success: boolean): Promise<void> {
    const skills = await this.deps.skillStore.list();
    const skill = skills.find((s) => s.id === skillId);
    if (!skill) return;

    const currentEff = skill.effectiveness ?? 0.5;
    const outcome = success ? 1.0 : 0.0;
    const newEff = 0.7 * currentEff + 0.3 * outcome;

    const updates: Record<string, unknown> = {
      effectiveness: Math.round(newEff * 1000) / 1000,
    };

    // Auto-disable if effectiveness drops below threshold
    if (newEff < 0.2 && skill.autoInvocable) {
      updates["autoInvocable"] = false;
    }

    // Mark as proven if effectiveness is high
    if (newEff > 0.8) {
      const currentTags = skill.tags ?? [];
      if (!currentTags.includes("proven")) {
        updates["tags"] = [...currentTags, "proven"];
      }
    }

    await this.deps.skillStore.update(skillId, updates);
  }

  /**
   * Extract a reusable skill pattern from a completed task.
   *
   * Builds a prompt asking Claude to analyze the task and identify
   * a reusable pattern. Returns a ProposedSkill or null if no
   * meaningful pattern was found.
   */
  async extractSkill(taskId: string): Promise<ProposedSkill | null> {
    const task = await this.deps.taskStore.getTask(taskId);
    if (!task || !task.description) return null;

    // Gather agent session context if available
    let agentContext = "";
    if (this.deps.agentSessionStore) {
      try {
        const sessions = await this.deps.agentSessionStore.getSessionsByTask(taskId);
        if (sessions.length > 0) {
          const lastSession = sessions[sessions.length - 1];
          if (lastSession) {
            const assistantMessages = lastSession.messages
              .filter((m) => m.role === "assistant")
              .slice(-3); // Last 3 assistant messages for context
            if (assistantMessages.length > 0) {
              agentContext = assistantMessages
                .map((m) => m.content.slice(0, 500))
                .join("\n---\n");
            }
          }
        }
      } catch {
        // Non-fatal: proceed without agent context
      }
    }

    const prompt = this.buildExtractionPrompt(task, agentContext);

    try {
      const raw = await this.callClaude(prompt);
      return this.parseExtractedSkill(raw);
    } catch {
      return null;
    }
  }

  /**
   * Propose a skill: create it in the store as a draft (autoInvocable=false)
   * and emit a skill.proposed event.
   */
  async proposeSkill(taskId: string, skill: ProposedSkill): Promise<string> {
    const task = await this.deps.taskStore.getTask(taskId);
    const projectId = task?.projectId ?? null;

    const created = await this.deps.skillStore.create({
      projectId,
      name: skill.name,
      description: skill.description,
      tags: [...skill.tags, "draft", "auto-extracted"],
      content: skill.content,
      scope: skill.scope,
      autoInvocable: false, // Draft: requires user approval
      userInvocable: true,
      fileConstraints: skill.fileConstraints,
      verificationCommands: skill.verificationCommands,
      composedWith: [],
      source: `task:${taskId}`,
    });

    await this.deps.eventBus.emit("skill.proposed", {
      skillId: created.id,
      skillName: skill.name,
      taskId,
      projectId,
    });

    return created.id;
  }

  // -- Private: task completion handler --------------------

  private async onTaskCompleted(taskId: string): Promise<void> {
    if (this.processing.has(taskId)) return;
    this.processing.add(taskId);

    try {
      const task = await this.deps.taskStore.getTask(taskId);
      if (!task) return;

      // Check existing skills for this project
      const existingSkills = await this.deps.skillStore.list({
        projectId: task.projectId,
      });

      // Don't over-generate skills
      if (existingSkills.length < 20) {
        const extracted = await this.extractSkill(taskId);
        if (extracted) {
          await this.proposeSkill(taskId, extracted);
        }
      }
    } catch {
      // Non-fatal: skill extraction failures must not break the task pipeline
    } finally {
      this.processing.delete(taskId);
    }
  }

  // -- Private: prompt construction ------------------------

  private buildExtractionPrompt(
    task: { title: string; description: string | null },
    agentContext: string,
  ): string {
    const parts: string[] = [];

    parts.push(
      `You are analyzing a completed development task to extract reusable skill patterns.`,
    );
    parts.push("");
    parts.push("## Task");
    parts.push(`- **Title**: ${task.title}`);
    parts.push(`- **Description**: ${task.description ?? "N/A"}`);

    if (agentContext) {
      parts.push("");
      parts.push("## Agent Output (last 3 messages, truncated)");
      parts.push(agentContext);
    }

    parts.push("");
    parts.push("## Instructions");
    parts.push(
      `Analyze this task and determine if there's a reusable pattern that could help future similar tasks. If you identify a pattern, respond with a JSON object. If no meaningful pattern exists, respond with {"skip": true}.`,
    );
    parts.push("");
    parts.push("Response format (JSON only, no markdown code blocks):");
    parts.push(`{`);
    parts.push(`  "name": "skill-name-kebab-case",`);
    parts.push(
      `  "description": "Brief description of what this skill teaches an agent",`,
    );
    parts.push(`  "tags": ["tag1", "tag2"],`);
    parts.push(
      `  "content": "The full markdown content of the skill - instructions, patterns, examples that an agent should follow when working on similar tasks",`,
    );
    parts.push(`  "scope": "workflow|expertise|hybrid",`);
    parts.push(`  "fileConstraints": ["optional/path/patterns"],`);
    parts.push(`  "verificationCommands": ["optional verification commands"]`);
    parts.push(`}`);

    return parts.join("\n");
  }

  // -- Private: parse Claude response ----------------------

  private parseExtractedSkill(raw: string): ProposedSkill | null {
    let text = raw.trim();

    // claude --print --output-format json returns a JSON array of content blocks
    try {
      const parsed = JSON.parse(text) as unknown;
      if (Array.isArray(parsed)) {
        const textBlock = (parsed as Array<Record<string, unknown>>).find(
          (b) => b["type"] === "text",
        );
        if (textBlock && typeof textBlock === "object" && "text" in textBlock) {
          text = (textBlock as { text: string }).text;
        }
      }
    } catch {
      // Not a JSON array wrapper, use raw text
    }

    // Try to extract JSON from markdown code blocks
    const jsonMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
    if (jsonMatch?.[1]) {
      text = jsonMatch[1];
    }

    // Try to extract a JSON object if text has surrounding content
    if (!text.trim().startsWith("{")) {
      const objMatch = /(\{[\s\S]*\})/.exec(text);
      if (objMatch?.[1]) {
        text = objMatch[1];
      }
    }

    let obj: Record<string, unknown>;
    try {
      obj = JSON.parse(text) as Record<string, unknown>;
    } catch {
      return null;
    }

    // Check for skip response
    if (obj["skip"] === true) {
      return null;
    }

    // Validate required fields
    const name = obj["name"];
    const description = obj["description"];
    const content = obj["content"];

    if (typeof name !== "string" || name.trim().length === 0) return null;
    if (typeof description !== "string" || description.trim().length === 0)
      return null;
    if (typeof content !== "string" || content.trim().length === 0) return null;

    // Validate scope
    const rawScope = String(obj["scope"] ?? "hybrid");
    const scope = VALID_SCOPES.has(rawScope)
      ? (rawScope as "workflow" | "expertise" | "hybrid")
      : "hybrid";

    // Parse arrays with fallbacks
    const tags = Array.isArray(obj["tags"])
      ? (obj["tags"] as unknown[]).map(String)
      : [];
    const fileConstraints = Array.isArray(obj["fileConstraints"])
      ? (obj["fileConstraints"] as unknown[]).map(String)
      : [];
    const verificationCommands = Array.isArray(obj["verificationCommands"])
      ? (obj["verificationCommands"] as unknown[]).map(String)
      : [];

    return {
      name: name.trim(),
      description: description.trim(),
      tags,
      content: content.trim(),
      scope,
      fileConstraints,
      verificationCommands,
    };
  }

  // -- Private: call Claude CLI ----------------------------

  private async callClaude(prompt: string): Promise<string> {
    const env = { ...process.env };

    // Strip CLAUDECODE env vars that interfere with child claude process
    for (const key of Object.keys(env)) {
      if (key === "CLAUDECODE" || key.startsWith("CLAUDE_CODE_")) {
        delete env[key];
      }
    }

    const { stdout } = await execFileAsync(
      "claude",
      ["--print", "--model", this.model, "--output-format", "json", "-p", prompt],
      {
        timeout: 60_000,
        env,
        maxBuffer: 1024 * 1024,
      },
    );

    return stdout;
  }
}
