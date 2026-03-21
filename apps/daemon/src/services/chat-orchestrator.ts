/**
 * Chat Orchestrator — the brain of the natural language interface.
 *
 * Receives user messages, classifies intent via regex patterns, and routes
 * to the appropriate handler. Supports a pending-action confirmation flow:
 * user says "add auth" -> orchestrator proposes -> user says "yes" -> execute.
 */

// ── Types ──────────────────────────────────────────────

export interface OrchestrateAction {
  type: string;
  label: string;
  payload: Record<string, unknown>;
}

export interface OrchestrateResponse {
  message: string;
  actions: OrchestrateAction[];
  suggestions: string[];
}

export type IntentType =
  | "status_query"
  | "project_query"
  | "task_query"
  | "agent_query"
  | "execute_intent"
  | "create_task"
  | "approve_action"
  | "reject_action"
  | "help_request"
  | "project_management"
  | "general_question";

export interface ClassifiedIntent {
  type: IntentType;
  confidence: number;
  raw: string;
}

export interface PendingAction {
  type: string;
  description: string;
  payload: Record<string, unknown>;
  createdAt: number;
}

export interface ChatOrchestratorDeps {
  projectStore: {
    list(): Promise<
      Array<{ id: string; name: string; description?: string; repoPath: string }>
    >;
  };
  taskStore: {
    list(filter?: { projectId?: string }): Promise<unknown[]>;
    create(data: unknown): Promise<unknown>;
  };
  agentSessionStore?: {
    list(filter?: Record<string, unknown>): Promise<unknown[]>;
  };
  eventBus: {
    emit(event: string, data: unknown): void;
  };
  taskDecomposer?: {
    startDecompose(input: {
      projectId: string;
      intent: string;
      strategy?: "parallel" | "sequential" | "auto";
    }): Promise<{
      planId: string;
      projectId: string;
      intent: string;
      done: Promise<{
        projectId: string;
        intent: string;
        strategy: string;
        tasks: Array<{
          id: string;
          title: string;
          description: string;
          priority: string;
          fileScope: string[];
        }>;
        rationale: string;
        estimatedComplexity: string;
        warnings: string[];
      }>;
    }>;
    approve(plan: {
      projectId: string;
      intent: string;
      strategy: string;
      tasks: Array<{
        id: string;
        title: string;
        description: string;
        priority: string;
        acceptanceCriteria: string;
        fileScope: string[];
        dependsOn: string[];
        parallelGroup: number;
      }>;
      rationale: string;
      estimatedComplexity: string;
      warnings: string[];
    }): Promise<{
      groupId: string;
      tasks: Array<{ id: string; title: string; localId: string }>;
      dependenciesCreated: number;
      decisionId: string;
    }>;
  };
  taskExecutor?: {
    executeGroup(groupId: string): Promise<unknown[]>;
  };
}

export interface OrchestrateRequest {
  message: string;
  projectId?: string;
  history?: Array<{ role: string; content: string }>;
}

// ── Intent classification patterns ─────────────────────

interface IntentPattern {
  type: IntentType;
  patterns: RegExp[];
  confidence: number;
}

const INTENT_PATTERNS: IntentPattern[] = [
  {
    type: "approve_action",
    patterns: [
      /^(yes|yep|yeah|y|confirm|approve|do it|go ahead|proceed|ok|okay|sure|absolutely|affirmative)$/i,
      /\b(yes|approve|confirm|go ahead|do it|proceed)\b.*\bplease\b/i,
      /\bapprove\s+(that|this|it)\b/i,
    ],
    confidence: 0.95,
  },
  {
    type: "reject_action",
    patterns: [
      /^(no|nope|nah|n|cancel|reject|abort|nevermind|never mind|stop)$/i,
      /\b(cancel|reject|abort|don't|do not)\b.*\b(that|this|it)\b/i,
      /\bnevermind\b/i,
    ],
    confidence: 0.95,
  },
  {
    type: "help_request",
    patterns: [
      /^(help|h|\?)$/i,
      /\b(help|what can you do|how do I|how to|usage|commands)\b/i,
      /\bwhat\s+(are|is)\s+(your|the)\s+(capabilities|features|commands)\b/i,
    ],
    confidence: 0.9,
  },
  {
    type: "agent_query",
    patterns: [
      /\b(list|show|get|which|what)\b.*\bagents?\b/i,
      /\bagents?\s+(status|running|active|list)\b/i,
      /\b(running|active)\s+agents?\b/i,
      /\bwho('s| is) working\b/i,
    ],
    confidence: 0.85,
  },
  {
    type: "project_query",
    patterns: [
      /\b(list|show|get|which|what)\b.*\bprojects?\b/i,
      /\bprojects?\s+(list|info|details|status)\b/i,
      /\btell me about\s+(the\s+)?project\b/i,
      /\bwhat projects\b/i,
    ],
    confidence: 0.85,
  },
  {
    type: "task_query",
    patterns: [
      /\b(list|show|get|which|what)\b.*\btasks?\b/i,
      /\btasks?\s+(list|info|details|status|remaining|open|pending)\b/i,
      /\bwhat('s| is) (left|remaining|open|pending|todo)\b/i,
      /\bhow many tasks\b/i,
    ],
    confidence: 0.85,
  },
  {
    type: "status_query",
    patterns: [
      /\b(status|overview|summary|dashboard|how('s| is) (it|everything|things) going)\b/i,
      /\bwhat('s| is) the (status|state|progress)\b/i,
      /\bgive me (a |an )?(status|overview|summary|update)\b/i,
      /\bhow are (things|we) doing\b/i,
    ],
    confidence: 0.85,
  },
  {
    type: "create_task",
    patterns: [
      /\bcreate\s+(a\s+)?task\b/i,
      /\badd\s+(a\s+)?task\b/i,
      /\bnew\s+task\b/i,
      /\bmake\s+(a\s+)?task\b/i,
    ],
    confidence: 0.85,
  },
  {
    type: "project_management",
    patterns: [
      /\b(create|add|new|setup|set up|initialize|init)\s+(a\s+)?project\b/i,
      /\b(delete|remove|archive)\s+(the\s+)?project\b/i,
      /\bproject\s+(settings|config|configuration)\b/i,
    ],
    confidence: 0.8,
  },
  {
    type: "execute_intent",
    patterns: [
      /\b(run|execute|do|build|implement|add|fix|update|refactor|deploy|test|write)\b/i,
      /\bcan you\b/i,
      /\bplease\s+(add|fix|update|build|implement|create|write|refactor)\b/i,
    ],
    confidence: 0.6,
  },
  {
    type: "general_question",
    patterns: [/./],
    confidence: 0.3,
  },
];

// ── Factory ────────────────────────────────────────────

export function createChatOrchestrator(deps: ChatOrchestratorDeps) {
  /** Pending action waiting for user confirmation, keyed by projectId (or "_global"). */
  const pendingActions = new Map<string, PendingAction>();

  // ── Intent classification ──────────────────────────

  function classifyIntent(message: string): ClassifiedIntent {
    const trimmed = message.trim();

    for (const entry of INTENT_PATTERNS) {
      for (const pattern of entry.patterns) {
        if (pattern.test(trimmed)) {
          return {
            type: entry.type,
            confidence: entry.confidence,
            raw: trimmed,
          };
        }
      }
    }

    // Fallback — should never reach here because general_question matches everything
    return { type: "general_question", confidence: 0.1, raw: trimmed };
  }

  // ── Intent handlers ────────────────────────────────

  async function handleStatusQuery(
    request: OrchestrateRequest,
  ): Promise<OrchestrateResponse> {
    const projects = await deps.projectStore.list();
    const tasks = await deps.taskStore.list(
      request.projectId ? { projectId: request.projectId } : undefined,
    );

    const projectCount = projects.length;
    const taskCount = tasks.length;

    const message =
      projectCount === 0
        ? "No projects found. Create a project to get started."
        : `You have ${projectCount} project${projectCount === 1 ? "" : "s"} and ${taskCount} task${taskCount === 1 ? "" : "s"}.`;

    return {
      message,
      actions: [],
      suggestions: projectCount === 0
        ? ["Create a project", "Help"]
        : ["Show projects", "Show tasks", "Create a task"],
    };
  }

  async function handleProjectQuery(
    _request: OrchestrateRequest,
  ): Promise<OrchestrateResponse> {
    const projects = await deps.projectStore.list();

    if (projects.length === 0) {
      return {
        message: "No projects found.",
        actions: [],
        suggestions: ["Create a project"],
      };
    }

    const lines = projects.map(
      (p) => `- **${p.name}**${p.description ? `: ${p.description}` : ""} (${p.repoPath})`,
    );

    return {
      message: `Found ${projects.length} project${projects.length === 1 ? "" : "s"}:\n${lines.join("\n")}`,
      actions: projects.map((p) => ({
        type: "view_project",
        label: p.name,
        payload: { projectId: p.id },
      })),
      suggestions: ["Show tasks", "Create a task"],
    };
  }

  async function handleTaskQuery(
    request: OrchestrateRequest,
  ): Promise<OrchestrateResponse> {
    const tasks = await deps.taskStore.list(
      request.projectId ? { projectId: request.projectId } : undefined,
    );

    if (tasks.length === 0) {
      return {
        message: request.projectId
          ? "No tasks found for this project."
          : "No tasks found.",
        actions: [],
        suggestions: ["Create a task", "Show projects"],
      };
    }

    return {
      message: `Found ${tasks.length} task${tasks.length === 1 ? "" : "s"}.`,
      actions: [],
      suggestions: ["Create a task", "Show status"],
    };
  }

  async function handleAgentQuery(
    _request: OrchestrateRequest,
  ): Promise<OrchestrateResponse> {
    if (!deps.agentSessionStore) {
      return {
        message: "Agent session tracking is not available.",
        actions: [],
        suggestions: ["Show status", "Show tasks"],
      };
    }

    const sessions = await deps.agentSessionStore.list({});

    if (sessions.length === 0) {
      return {
        message: "No active agent sessions.",
        actions: [],
        suggestions: ["Show tasks", "Show projects"],
      };
    }

    return {
      message: `There ${sessions.length === 1 ? "is" : "are"} ${sessions.length} agent session${sessions.length === 1 ? "" : "s"} active.`,
      actions: [],
      suggestions: ["Show tasks", "Show status"],
    };
  }

  async function handleExecuteIntent(
    request: OrchestrateRequest,
  ): Promise<OrchestrateResponse> {
    const key = request.projectId ?? "_global";

    // Store as pending action awaiting confirmation
    const pending: PendingAction = {
      type: "execute",
      description: request.message,
      payload: {
        message: request.message,
        projectId: request.projectId,
      },
      createdAt: Date.now(),
    };
    pendingActions.set(key, pending);

    return {
      message: `I can help with that: "${request.message}". Shall I proceed?`,
      actions: [
        {
          type: "confirm",
          label: "Approve",
          payload: { action: "approve" },
        },
        {
          type: "confirm",
          label: "Reject",
          payload: { action: "reject" },
        },
      ],
      suggestions: ["Yes", "No", "Tell me more"],
    };
  }

  async function handleCreateTask(
    request: OrchestrateRequest,
  ): Promise<OrchestrateResponse> {
    const key = request.projectId ?? "_global";

    // Extract a rough title from the message
    const titleMatch = request.message.match(
      /(?:create|add|new|make)\s+(?:a\s+)?task\s*[:\-—]?\s*(.*)/i,
    );
    const title = titleMatch?.[1]?.trim() || request.message;

    const pending: PendingAction = {
      type: "create_task",
      description: `Create task: "${title}"`,
      payload: {
        title,
        projectId: request.projectId,
      },
      createdAt: Date.now(),
    };
    pendingActions.set(key, pending);

    return {
      message: `I'll create a task: "${title}". Confirm?`,
      actions: [
        {
          type: "confirm",
          label: "Approve",
          payload: { action: "approve" },
        },
        {
          type: "confirm",
          label: "Reject",
          payload: { action: "reject" },
        },
      ],
      suggestions: ["Yes", "No"],
    };
  }

  async function handleApprove(
    request: OrchestrateRequest,
  ): Promise<OrchestrateResponse> {
    const key = request.projectId ?? "_global";
    const pending = pendingActions.get(key);

    if (!pending) {
      return {
        message: "Nothing pending to approve.",
        actions: [],
        suggestions: ["Show status", "Help"],
      };
    }

    pendingActions.delete(key);

    if (pending.type === "create_task") {
      const task = await deps.taskStore.create({
        title: pending.payload["title"],
        projectId: pending.payload["projectId"],
      });
      deps.eventBus.emit("task:created", task);

      return {
        message: `Task created: "${pending.payload["title"] as string}".`,
        actions: [
          {
            type: "view_task",
            label: "View task",
            payload: { task },
          },
        ],
        suggestions: ["Show tasks", "Create another task"],
      };
    }

    if (pending.type === "execute") {
      const projectId = pending.payload["projectId"] as string | undefined;

      // If a task decomposer is available and we have a projectId, decompose the intent
      if (deps.taskDecomposer && projectId) {
        try {
          deps.eventBus.emit("chat:decomposing", {
            message: pending.description,
            projectId,
          });

          const session = await deps.taskDecomposer.startDecompose({
            projectId,
            intent: pending.description,
            strategy: "auto",
          });

          const plan = await session.done;

          const taskSummary = plan.tasks
            .map((t) => `- **${t.title}** (${t.priority}) — ${t.fileScope.join(", ")}`)
            .join("\n");

          // Approve the plan to create tasks in DB
          const materialized = await deps.taskDecomposer.approve(plan as Parameters<NonNullable<ChatOrchestratorDeps["taskDecomposer"]>["approve"]>[0]);

          deps.eventBus.emit("chat:tasks_created", {
            groupId: materialized.groupId,
            taskCount: materialized.tasks.length,
            projectId,
          });

          // If a task executor is available, kick off execution
          if (deps.taskExecutor) {
            deps.eventBus.emit("chat:execution_started", {
              groupId: materialized.groupId,
              projectId,
            });

            // Fire-and-forget: execute group in background
            void deps.taskExecutor.executeGroup(materialized.groupId).catch((err: unknown) => {
              deps.eventBus.emit("chat:execution_failed", {
                groupId: materialized.groupId,
                error: err instanceof Error ? err.message : "Execution failed",
              });
            });
          }

          const warningText = plan.warnings.length > 0
            ? `\n\n**Warnings:**\n${plan.warnings.map((w) => `- ${w}`).join("\n")}`
            : "";

          return {
            message: `Decomposed "${pending.description}" into ${materialized.tasks.length} tasks (${plan.estimatedComplexity} complexity):\n\n${taskSummary}${warningText}\n\nGroup ID: ${materialized.groupId}${deps.taskExecutor ? " — execution started." : " — ready for execution."}`,
            actions: [
              {
                type: "decomposition_complete",
                label: "Tasks created",
                payload: {
                  groupId: materialized.groupId,
                  tasks: materialized.tasks,
                  projectId,
                },
              },
            ],
            suggestions: ["Show status", "Show tasks"],
          };
        } catch (err: unknown) {
          const errorMsg = err instanceof Error ? err.message : "Decomposition failed";
          deps.eventBus.emit("chat:decomposition_failed", {
            error: errorMsg,
            projectId,
          });

          return {
            message: `Failed to decompose: ${errorMsg}`,
            actions: [],
            suggestions: ["Try again", "Show status"],
          };
        }
      }

      // Fallback: no decomposer available, emit event as before
      deps.eventBus.emit("chat:execute", pending.payload);

      return {
        message: `Executing: "${pending.description}".`,
        actions: [
          {
            type: "execution_started",
            label: "Execution started",
            payload: pending.payload,
          },
        ],
        suggestions: ["Show status", "Show tasks"],
      };
    }

    return {
      message: `Approved action: ${pending.description}`,
      actions: [],
      suggestions: ["Show status"],
    };
  }

  async function handleReject(
    request: OrchestrateRequest,
  ): Promise<OrchestrateResponse> {
    const key = request.projectId ?? "_global";
    const pending = pendingActions.get(key);

    if (!pending) {
      return {
        message: "Nothing pending to cancel.",
        actions: [],
        suggestions: ["Show status", "Help"],
      };
    }

    pendingActions.delete(key);

    return {
      message: `Cancelled: "${pending.description}".`,
      actions: [],
      suggestions: ["Show status", "Help"],
    };
  }

  function handleHelp(): OrchestrateResponse {
    return {
      message: [
        "Here's what I can help with:",
        "- **Status** — get an overview of projects and tasks",
        "- **Projects** — list and manage projects",
        "- **Tasks** — list, create, and manage tasks",
        "- **Agents** — check running agent sessions",
        "- **Execute** — describe what you want to build and I'll propose actions",
        "- **Approve / Reject** — confirm or cancel proposed actions",
        "",
        'Try saying "show status", "list tasks", or "add authentication to the API".',
      ].join("\n"),
      actions: [],
      suggestions: ["Show status", "List projects", "List tasks"],
    };
  }

  function handleProjectManagement(
    request: OrchestrateRequest,
  ): OrchestrateResponse {
    return {
      message: `Project management request noted: "${request.message}". This will be available soon.`,
      actions: [],
      suggestions: ["Show projects", "Show status"],
    };
  }

  function handleGeneralQuestion(
    request: OrchestrateRequest,
  ): OrchestrateResponse {
    return {
      message: `I'm not sure how to help with "${request.message}". Try asking for help to see what I can do.`,
      actions: [],
      suggestions: ["Help", "Show status"],
    };
  }

  // ── Main orchestration ─────────────────────────────

  async function orchestrate(
    request: OrchestrateRequest,
  ): Promise<OrchestrateResponse> {
    const intent = classifyIntent(request.message);

    switch (intent.type) {
      case "status_query":
        return handleStatusQuery(request);
      case "project_query":
        return handleProjectQuery(request);
      case "task_query":
        return handleTaskQuery(request);
      case "agent_query":
        return handleAgentQuery(request);
      case "execute_intent":
        return handleExecuteIntent(request);
      case "create_task":
        return handleCreateTask(request);
      case "approve_action":
        return handleApprove(request);
      case "reject_action":
        return handleReject(request);
      case "help_request":
        return handleHelp();
      case "project_management":
        return handleProjectManagement(request);
      case "general_question":
        return handleGeneralQuestion(request);
      default: {
        // Exhaustiveness check
        const _exhaustive: never = intent.type;
        return _exhaustive;
      }
    }
  }

  return { orchestrate, classifyIntent };
}
