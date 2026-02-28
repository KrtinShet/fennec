import {
  pgTable,
  uuid,
  text,
  varchar,
  timestamp,
  jsonb,
  integer,
  boolean,
  serial,
  uniqueIndex,
  index,
  pgEnum,
  numeric,
  customType,
} from "drizzle-orm/pg-core";

// --- Custom pgvector type ---

const vector = customType<{
  data: number[];
  driverData: string;
  config: { dimensions: number };
}>({
  dataType(config) {
    return `vector(${config?.dimensions ?? 1536})`;
  },
  toDriver(value) {
    return `[${value.join(",")}]`;
  },
  fromDriver(value) {
    return value
      .slice(1, -1)
      .split(",")
      .map(Number);
  },
});

// --- Enums ---

export const taskStatusEnum = pgEnum("task_status", [
  "open",
  "assigned",
  "in_progress",
  "review",
  "done",
  "closed",
]);

export const taskPriorityEnum = pgEnum("task_priority", [
  "low",
  "medium",
  "high",
]);

export const workflowTypeEnum = pgEnum("workflow_type", ["full", "light"]);

export const taskGroupStatusEnum = pgEnum("task_group_status", [
  "open",
  "executing",
  "completed",
  "failed",
]);

export const sessionStatusEnum = pgEnum("session_status", [
  "active",
  "idle",
  "stuck",
  "completed",
  "errored",
]);

export const messageRoleEnum = pgEnum("message_role", [
  "agent",
  "system",
  "user",
]);

export const knowledgeTypeEnum = pgEnum("knowledge_type", [
  "decision",
  "conversation",
  "code_change",
  "task",
  "diagram",
  "document",
]);

export const diagramTypeEnum = pgEnum("diagram_type", [
  "mermaid",
  "flow",
  "architecture",
  "flowchart",
  "sequence",
  "classDiagram",
  "erDiagram",
  "stateDiagram",
  "c4",
]);

// --- Tables ---

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  description: text("description"),
  repoPath: text("repo_path").notNull(),
  config: jsonb("config").$type<Record<string, unknown>>().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const taskGroups = pgTable(
  "task_groups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    status: taskGroupStatusEnum("status").notNull().default("open"),
    branchName: text("branch_name"),
    prUrl: text("pr_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("task_groups_project_id_idx").on(t.projectId),
    index("task_groups_status_idx").on(t.status),
  ],
);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    groupId: uuid("group_id").references(() => taskGroups.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    description: text("description"),
    status: taskStatusEnum("status").notNull().default("open"),
    priority: taskPriorityEnum("priority").notNull().default("medium"),
    workflowType: workflowTypeEnum("workflow_type").notNull().default("full"),
    acceptanceCriteria: text("acceptance_criteria"),
    assignedTo: text("assigned_to"),
    agentPlugin: text("agent_plugin"),
    runtimePlugin: text("runtime_plugin"),
    workspacePlugin: text("workspace_plugin"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("tasks_project_id_idx").on(t.projectId),
    index("tasks_status_idx").on(t.status),
    index("tasks_group_id_idx").on(t.groupId),
  ],
);

export const taskDependencies = pgTable(
  "task_dependencies",
  {
    id: serial("id").primaryKey(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    dependsOnTaskId: uuid("depends_on_task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
  },
  (t) => [
    uniqueIndex("task_dep_unique_idx").on(t.taskId, t.dependsOnTaskId),
  ],
);

export const agentSessions = pgTable(
  "agent_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    agentPlugin: text("agent_plugin").notNull(),
    status: sessionStatusEnum("status").notNull().default("active"),
    pid: integer("pid"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
  },
  (t) => [
    index("agent_sessions_task_id_idx").on(t.taskId),
    index("agent_sessions_status_idx").on(t.status),
  ],
);

export const agentMessages = pgTable(
  "agent_messages",
  {
    id: serial("id").primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => agentSessions.id, { onDelete: "cascade" }),
    role: messageRoleEnum("role").notNull(),
    content: text("content").notNull(),
    timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("agent_messages_session_id_idx").on(t.sessionId),
  ],
);

export const knowledgeEntries = pgTable(
  "knowledge_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    type: knowledgeTypeEnum("type").notNull(),
    content: text("content").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("knowledge_entries_project_id_idx").on(t.projectId),
    index("knowledge_entries_type_idx").on(t.type),
  ],
);

export const knowledgeEmbeddings = pgTable(
  "knowledge_embeddings",
  {
    id: serial("id").primaryKey(),
    entryId: uuid("entry_id")
      .notNull()
      .references(() => knowledgeEntries.id, { onDelete: "cascade" }),
    embedding: vector("embedding", { dimensions: 1536 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("knowledge_embeddings_entry_id_idx").on(t.entryId),
  ],
);

export const decisions = pgTable(
  "decisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    rationale: text("rationale"),
    context: text("context"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("decisions_project_id_idx").on(t.projectId),
  ],
);

export const diagrams = pgTable(
  "diagrams",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    type: diagramTypeEnum("type").notNull(),
    content: text("content").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("diagrams_project_id_idx").on(t.projectId),
  ],
);

export const workflows = pgTable("workflows", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  description: text("description"),
  template: jsonb("template").$type<Record<string, unknown>>().default({}),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const events = pgTable(
  "events",
  {
    id: serial("id").primaryKey(),
    type: text("type").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().default({}),
    timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("events_type_idx").on(t.type),
    index("events_timestamp_idx").on(t.timestamp),
  ],
);

export const costEvents = pgTable(
  "cost_events",
  {
    id: serial("id").primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => agentSessions.id, { onDelete: "cascade" }),
    inputTokens: integer("input_tokens").notNull(),
    outputTokens: integer("output_tokens").notNull(),
    cost: numeric("cost", { precision: 10, scale: 6 }).notNull(),
    model: text("model").notNull(),
    timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("cost_events_session_id_idx").on(t.sessionId),
  ],
);

// --- Chat Enums ---

export const chatMessageRoleEnum = pgEnum("chat_message_role", [
  "user",
  "assistant",
  "system",
  "tool_use",
  "tool_result",
]);

// --- Chat Tables ---

export const chatThreads = pgTable(
  "chat_threads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    mode: text("mode").notNull().default("planning"),
    claudeSessionId: text("claude_session_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
    agentPlugin: text("agent_plugin"),
    runtimePlugin: text("runtime_plugin"),
    workspacePlugin: text("workspace_plugin"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("chat_threads_project_id_idx").on(t.projectId),
  ],
);

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => chatThreads.id, { onDelete: "cascade" }),
    role: chatMessageRoleEnum("role").notNull(),
    content: text("content").notNull(),
    toolName: text("tool_name"),
    toolCallId: text("tool_call_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("chat_messages_thread_id_idx").on(t.threadId),
  ],
);

// --- Chat inferred types ---

export type ChatThread = typeof chatThreads.$inferSelect;
export type ChatMessage = typeof chatMessages.$inferSelect;

// --- SDLC / AI-DLC Enums ---

export const ideaStatusEnum = pgEnum("idea_status", [
  "open",
  "elaborating",
  "proposal_created",
  "completed",
  "closed",
]);

export const proposalStatusEnum = pgEnum("proposal_status", [
  "draft",
  "pending",
  "approved",
  "rejected",
]);

export const elaborationDepthEnum = pgEnum("elaboration_depth", [
  "minimal",
  "standard",
  "comprehensive",
]);

export const elaborationStatusEnum = pgEnum("elaboration_status", [
  "active",
  "answered",
  "validated",
  "resolved",
]);

// --- SDLC Tables ---

export const ideas = pgTable(
  "ideas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 500 }).notNull(),
    content: text("content"),
    status: ideaStatusEnum("status").notNull().default("open"),
    assignedTo: varchar("assigned_to", { length: 255 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("ideas_project_id_idx").on(t.projectId),
    index("ideas_status_idx").on(t.status),
  ],
);

export const proposals = pgTable(
  "proposals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    ideaId: uuid("idea_id").references(() => ideas.id),
    title: varchar("title", { length: 500 }).notNull(),
    description: text("description"),
    status: proposalStatusEnum("status").notNull().default("draft"),
    reviewNote: text("review_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("proposals_project_id_idx").on(t.projectId),
    index("proposals_status_idx").on(t.status),
  ],
);

export const elaborationRounds = pgTable(
  "elaboration_rounds",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ideaId: uuid("idea_id")
      .notNull()
      .references(() => ideas.id, { onDelete: "cascade" }),
    depth: elaborationDepthEnum("depth").notNull(),
    status: elaborationStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("elaboration_rounds_idea_id_idx").on(t.ideaId),
  ],
);

export const elaborationQuestions = pgTable(
  "elaboration_questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    roundId: uuid("round_id")
      .notNull()
      .references(() => elaborationRounds.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    category: varchar("category", { length: 100 }).notNull(),
    required: boolean("required").notNull().default(true),
    options: jsonb("options").$type<Array<{ id: string; label: string; description?: string }>>(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [
    index("elaboration_questions_round_id_idx").on(t.roundId),
  ],
);

export const elaborationAnswers = pgTable(
  "elaboration_answers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => elaborationQuestions.id, { onDelete: "cascade" }),
    selectedOption: varchar("selected_option", { length: 255 }),
    customText: text("custom_text"),
    answeredAt: timestamp("answered_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("elaboration_answers_question_id_idx").on(t.questionId),
  ],
);

export const workflowInstances = pgTable(
  "workflow_instances",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    type: workflowTypeEnum("type").notNull(),
    status: text("status").notNull().default("pending"),
    currentStep: text("current_step"),
    steps: jsonb("steps").$type<Array<{ name: string; status: string; enteredAt?: string; completedAt?: string; metadata?: Record<string, unknown> }>>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("workflow_instances_task_id_idx").on(t.taskId),
    index("workflow_instances_status_idx").on(t.status),
  ],
);
