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
  real,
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

export const taskSourceEnum = pgEnum("task_source", [
  "original",
  "follow_up",
  "intervention",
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

// --- Auth / RBAC Enums ---

export const orgRoleEnum = pgEnum("org_role", [
  "owner",
  "admin",
  "developer",
  "viewer",
]);

// --- Tables ---

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    slug: varchar("slug", { length: 255 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("organizations_slug_idx").on(t.slug),
  ],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: varchar("email", { length: 255 }).notNull(),
    name: text("name"),
    passwordHash: text("password_hash"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("users_email_idx").on(t.email),
  ],
);

export const orgMemberships = pgTable(
  "org_memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    role: orgRoleEnum("role").notNull().default("developer"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("org_memberships_user_org_idx").on(t.userId, t.orgId),
    index("org_memberships_org_id_idx").on(t.orgId),
  ],
);

export const apiKeys = pgTable(
  "api_keys",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    keyHash: text("key_hash").notNull(),
    label: varchar("label", { length: 255 }),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("api_keys_key_hash_idx").on(t.keyHash),
    index("api_keys_user_id_idx").on(t.userId),
    index("api_keys_org_id_idx").on(t.orgId),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    token: text("token").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("sessions_token_idx").on(t.token),
    index("sessions_user_id_idx").on(t.userId),
    index("sessions_expires_at_idx").on(t.expiresAt),
  ],
);

export const invites = pgTable(
  "invites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    email: varchar("email", { length: 255 }).notNull(),
    role: orgRoleEnum("role").notNull().default("developer"),
    token: varchar("token", { length: 128 }).notNull(),
    invitedBy: uuid("invited_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("invites_token_idx").on(t.token),
    index("invites_org_id_idx").on(t.orgId),
    index("invites_email_idx").on(t.email),
  ],
);

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  description: text("description"),
  repoPath: text("repo_path").notNull(),
  orgId: uuid("org_id").references(() => organizations.id, { onDelete: "set null" }),
  config: jsonb("config").$type<Record<string, unknown>>().default({}),
  roleConfig: jsonb("role_config").$type<Record<string, { agentPlugin?: string; model?: string; runtimePlugin?: string; extraArgs?: string[] }>>(),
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
    proposalId: uuid("proposal_id").references(() => proposals.id, { onDelete: "set null" }),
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
    source: taskSourceEnum("source").default("original"),
    missionId: uuid("mission_id"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("tasks_project_id_idx").on(t.projectId),
    index("tasks_status_idx").on(t.status),
    index("tasks_group_id_idx").on(t.groupId),
    index("tasks_mission_id_idx").on(t.missionId),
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
    role: text("role"),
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

// --- Skill Enums ---

export const skillScopeEnum = pgEnum("skill_scope", [
  "workflow",
  "expertise",
  "hybrid",
]);

export const skillInvocationTypeEnum = pgEnum("skill_invocation_type", [
  "auto",
  "user",
  "composed",
]);

// --- Mission Enums ---

export const missionStatusEnum = pgEnum("mission_status", [
  "planning",
  "approved",
  "executing",
  "paused",
  "validating",
  "completed",
  "failed",
]);

export const milestoneStatusEnum = pgEnum("milestone_status", [
  "pending",
  "executing",
  "validating",
  "passed",
  "failed",
]);

export const missionEventTypeEnum = pgEnum("mission_event_type", [
  "task_started",
  "task_completed",
  "task_failed",
  "milestone_reached",
  "milestone_validated",
  "replan",
  "intervention",
  "followup_created",
  "context_injection",
  "budget_warning",
  "error",
]);

// --- Skill Tables ---

export const skills = pgTable(
  "skills",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description"),
    tags: jsonb("tags").$type<string[]>().default([]),
    content: text("content").notNull(),
    scope: skillScopeEnum("scope").notNull().default("hybrid"),
    autoInvocable: boolean("auto_invocable").notNull().default(true),
    userInvocable: boolean("user_invocable").notNull().default(true),
    fileConstraints: jsonb("file_constraints").$type<string[]>().default([]),
    verificationCommands: jsonb("verification_commands").$type<string[]>().default([]),
    composedWith: jsonb("composed_with").$type<string[]>().default([]),
    effectiveness: numeric("effectiveness", { precision: 4, scale: 3 }).notNull().default("0.500"),
    version: integer("version").notNull().default(1),
    source: text("source"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("skills_project_id_idx").on(t.projectId),
    index("skills_name_idx").on(t.name),
    uniqueIndex("skills_name_project_id_idx").on(t.name, t.projectId),
  ],
);

export const skillInvocations = pgTable(
  "skill_invocations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    skillId: uuid("skill_id")
      .notNull()
      .references(() => skills.id, { onDelete: "cascade" }),
    taskId: uuid("task_id").references(() => tasks.id, { onDelete: "set null" }),
    sessionId: uuid("session_id").references(() => agentSessions.id, { onDelete: "set null" }),
    invocationType: skillInvocationTypeEnum("invocation_type").notNull(),
    success: boolean("success"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("skill_invocations_skill_id_idx").on(t.skillId),
    index("skill_invocations_task_id_idx").on(t.taskId),
  ],
);

// --- Mission Tables ---

export const missions = pgTable(
  "missions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    intent: text("intent").notNull(),
    strategy: text("strategy").notNull().default("auto"),
    status: missionStatusEnum("status").notNull().default("approved"),
    groupId: uuid("group_id").references(() => taskGroups.id, { onDelete: "set null" }),
    config: jsonb("config").$type<{
      maxConcurrency?: number;
      milestoneInterval?: number;
      budgetLimit?: number;
      roleOverrides?: Record<string, { agentPlugin?: string; model?: string; runtimePlugin?: string }>;
    }>().default({}),
    progress: jsonb("progress").$type<{
      totalTasks: number;
      completedTasks: number;
      failedTasks: number;
      currentMilestone: number;
      originalTasks: number;
      followUpTasks: number;
    }>().default({ totalTasks: 0, completedTasks: 0, failedTasks: 0, currentMilestone: 0, originalTasks: 0, followUpTasks: 0 }),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("missions_project_id_idx").on(t.projectId),
    index("missions_status_idx").on(t.status),
  ],
);

export const missionMilestones = pgTable(
  "mission_milestones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    missionId: uuid("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "cascade" }),
    index: integer("index").notNull(),
    title: text("title").notNull(),
    status: milestoneStatusEnum("status").notNull().default("pending"),
    taskIds: jsonb("task_ids").$type<string[]>().default([]),
    validationResult: jsonb("validation_result").$type<{
      passed: boolean;
      buildOutput?: string;
      testOutput?: string;
      errors?: string[];
      warnings?: string[];
      regressions?: Array<{ testName: string; suite?: string; error?: string }>;
    }>(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("mission_milestones_mission_id_idx").on(t.missionId),
    uniqueIndex("mission_milestones_mission_idx_idx").on(t.missionId, t.index),
  ],
);

export const missionEvents = pgTable(
  "mission_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    missionId: uuid("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "cascade" }),
    type: missionEventTypeEnum("type").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("mission_events_mission_id_idx").on(t.missionId),
    index("mission_events_type_idx").on(t.type),
  ],
);

// --- Skill & Mission inferred types ---

export type Skill = typeof skills.$inferSelect;
export type NewSkill = typeof skills.$inferInsert;
export type SkillInvocation = typeof skillInvocations.$inferSelect;
export type Mission = typeof missions.$inferSelect;
export type NewMission = typeof missions.$inferInsert;
export type MissionMilestone = typeof missionMilestones.$inferSelect;
export type MissionEvent = typeof missionEvents.$inferSelect;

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

// --- Notifications ---

export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("notifications_read_at_idx").on(t.readAt),
    index("notifications_created_at_idx").on(t.createdAt),
  ],
);

// --- Observability Tables ---

// --- Document Tables ---

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    type: text("type").notNull(), // markdown, mermaid, spec, adr, runbook
    content: text("content").notNull().default(""),
    version: integer("version").notNull().default(1),
    parentId: uuid("parent_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("documents_project_id_idx").on(t.projectId),
    index("documents_parent_id_idx").on(t.parentId),
    index("documents_type_idx").on(t.type),
  ],
);

export const documentVersions = pgTable(
  "document_versions",
  {
    id: serial("id").primaryKey(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("doc_versions_document_id_idx").on(t.documentId),
  ],
);

// --- Observability Tables ---

export const executionStageTimings = pgTable(
  "execution_stage_timings",
  {
    id: serial("id").primaryKey(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    attempt: integer("attempt").notNull().default(1),
    stage: text("stage").notNull(),
    enteredAt: timestamp("entered_at", { withTimezone: true }).notNull(),
    exitedAt: timestamp("exited_at", { withTimezone: true }),
    durationMs: integer("duration_ms"),
  },
  (t) => [
    index("exec_stage_timings_task_id_idx").on(t.taskId),
    index("exec_stage_timings_stage_idx").on(t.stage),
  ],
);

// --- Auth / RBAC inferred types ---

export type Organization = typeof organizations.$inferSelect;
export type NewOrganization = typeof organizations.$inferInsert;
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type OrgMembership = typeof orgMemberships.$inferSelect;
export type NewOrgMembership = typeof orgMemberships.$inferInsert;
export type ApiKey = typeof apiKeys.$inferSelect;
export type NewApiKey = typeof apiKeys.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;

// --- Context Engine, Agent Roles, Execution Engine, Attention, Timeline Tables ---

export const agentMemories = pgTable(
  "agent_memories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    category: text("category").notNull(), // 'gotcha' | 'convention' | 'pattern' | 'architecture' | 'environment' | 'preference'
    content: text("content").notNull(),
    confidence: real("confidence").notNull().default(0.5),
    hitCount: integer("hit_count").notNull().default(0),
    source: text("source"), // session ID that extracted this
    supersededBy: uuid("superseded_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("agent_memories_project_id_idx").on(t.projectId),
    index("agent_memories_category_idx").on(t.category),
  ],
);

export const contextCache = pgTable(
  "context_cache",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cacheKey: text("cache_key").notNull().unique(),
    taskId: uuid("task_id").notNull(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    compiledContext: text("compiled_context").notNull(),
    chunks: jsonb("chunks").notNull(),
    totalTokens: integer("total_tokens").notNull(),
    sources: jsonb("sources").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    index("context_cache_task_id_idx").on(t.taskId),
    index("context_cache_project_id_idx").on(t.projectId),
    index("context_cache_expires_at_idx").on(t.expiresAt),
  ],
);

export const timelineEvents = pgTable(
  "timeline_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: text("session_id").notNull(),
    taskId: uuid("task_id"),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // 'tool_start' | 'tool_end' | 'prompt_submit' | 'attention_change' | 'error' | 'session_start' | 'session_end'
    toolName: text("tool_name"),
    toolInput: text("tool_input"),
    status: text("status"), // 'pending' | 'success' | 'failure'
    durationMs: integer("duration_ms"),
    metadata: jsonb("metadata"),
    timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("timeline_events_session_id_idx").on(t.sessionId),
    index("timeline_events_task_id_idx").on(t.taskId),
    index("timeline_events_project_id_idx").on(t.projectId),
    index("timeline_events_kind_idx").on(t.kind),
  ],
);

export const attentionStates = pgTable(
  "attention_states",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: text("session_id").notNull().unique(),
    taskId: uuid("task_id"),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    state: text("state").notNull().default("idle"), // 'idle' | 'working' | 'needs_input' | 'completed' | 'failed' | 'stuck'
    title: text("title").notNull(),
    reason: text("reason"),
    metadata: jsonb("metadata"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("attention_states_project_id_idx").on(t.projectId),
    index("attention_states_state_idx").on(t.state),
  ],
);

export const budgetEntries = pgTable(
  "budget_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    taskId: uuid("task_id"),
    sessionId: text("session_id"),
    model: text("model").notNull(),
    promptTokens: integer("prompt_tokens").notNull(),
    completionTokens: integer("completion_tokens").notNull(),
    cost: real("cost").notNull(),
    timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("budget_entries_project_id_idx").on(t.projectId),
    index("budget_entries_task_id_idx").on(t.taskId),
  ],
);

export const budgetConfigs = pgTable("budget_configs", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id")
    .notNull()
    .unique()
    .references(() => projects.id, { onDelete: "cascade" }),
  ceilingDollars: real("ceiling_dollars").notNull(),
  enforcement: text("enforcement").notNull().default("warn"), // 'warn' | 'pause' | 'halt'
  alertThresholds: jsonb("alert_thresholds").notNull().default([0.5, 0.75, 0.9]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const executionSessions = pgTable(
  "execution_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taskId: uuid("task_id").notNull(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // 'scout' | 'researcher' | 'architect' | 'worker' | 'reviewer' | 'verifier' | 'fixer'
    modelTier: text("model_tier").notNull(), // 'light' | 'standard' | 'heavy'
    status: text("status").notNull().default("pending"), // 'pending' | 'running' | 'completed' | 'failed' | 'stuck' | 'timeout'
    tokensUsed: integer("tokens_used").default(0),
    cost: real("cost").default(0),
    retryCount: integer("retry_count").notNull().default(0),
    error: text("error"),
    compiledContextKey: text("compiled_context_key"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("execution_sessions_task_id_idx").on(t.taskId),
    index("execution_sessions_project_id_idx").on(t.projectId),
    index("execution_sessions_status_idx").on(t.status),
  ],
);

export const executionLocks = pgTable("execution_locks", {
  id: uuid("id").primaryKey().defaultRandom(),
  pid: integer("pid").notNull(),
  hostname: text("hostname").notNull(),
  activeSessions: jsonb("active_sessions").notNull().default([]),
  lastHeartbeat: timestamp("last_heartbeat", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// --- Context Engine, Execution, Attention inferred types ---

export type AgentMemory = typeof agentMemories.$inferSelect;
export type NewAgentMemory = typeof agentMemories.$inferInsert;
export type ContextCacheEntry = typeof contextCache.$inferSelect;
export type NewContextCacheEntry = typeof contextCache.$inferInsert;
export type TimelineEvent = typeof timelineEvents.$inferSelect;
export type NewTimelineEvent = typeof timelineEvents.$inferInsert;
export type AttentionState = typeof attentionStates.$inferSelect;
export type NewAttentionState = typeof attentionStates.$inferInsert;
export type BudgetEntry = typeof budgetEntries.$inferSelect;
export type NewBudgetEntry = typeof budgetEntries.$inferInsert;
export type BudgetConfig = typeof budgetConfigs.$inferSelect;
export type NewBudgetConfig = typeof budgetConfigs.$inferInsert;
export type ExecutionSession = typeof executionSessions.$inferSelect;
export type NewExecutionSession = typeof executionSessions.$inferInsert;
export type ExecutionLock = typeof executionLocks.$inferSelect;
export type NewExecutionLock = typeof executionLocks.$inferInsert;

// --- Project DNA, Context Protocol, Feedback, Approvals, Agent Replay, Autonomy Learning Enums ---

export const dnaStatusEnum = pgEnum("dna_status", [
  "draft",
  "active",
  "stale",
  "archived",
]);

export const autonomyLevelEnum = pgEnum("autonomy_level", [
  "full_auto",
  "approve_ticket",
  "approve_spec",
  "manual",
]);

export const contextEntryTypeEnum = pgEnum("context_entry_type", [
  "decision",
  "feedback",
  "roadmap",
  "convention",
  "architecture",
  "dependency",
]);

export const feedbackStatusEnum = pgEnum("feedback_status", [
  "new",
  "triaged",
  "approved",
  "in_progress",
  "resolved",
  "rejected",
]);

export const feedbackSourceEnum = pgEnum("feedback_source", [
  "slack",
  "discord",
  "github",
  "email",
  "manual",
]);

export const approvalStatusEnum = pgEnum("approval_status", [
  "pending",
  "approved",
  "rejected",
]);

// --- Project DNA Tables ---

export const projectDna = pgTable(
  "project_dna",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .unique()
      .references(() => projects.id, { onDelete: "cascade" }),
    version: integer("version").notNull().default(1),
    status: dnaStatusEnum("status").default("draft"),
    architecture: jsonb("architecture").$type<Record<string, unknown>>(),
    conventions: jsonb("conventions").$type<Record<string, unknown>>(),
    roadmap: jsonb("roadmap").$type<Record<string, unknown>>(),
    guardrails: jsonb("guardrails").$type<Record<string, unknown>>(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    generatedAt: timestamp("generated_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index("project_dna_project_id_idx").on(t.projectId),
    index("project_dna_status_idx").on(t.status),
  ],
);

export const dnaDecisions = pgTable(
  "dna_decisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dnaId: uuid("dna_id").references(() => projectDna.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    context: text("context"),
    decision: text("decision").notNull(),
    consequences: text("consequences"),
    pinned: boolean("pinned").default(false),
    relevanceScore: real("relevance_score").default(1.0),
    decidedAt: timestamp("decided_at", { withTimezone: true }).defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index("dna_decisions_dna_id_idx").on(t.dnaId),
    index("dna_decisions_pinned_idx").on(t.pinned),
  ],
);

export const projectDependencies = pgTable(
  "project_dependencies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sourceProjectId: uuid("source_project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    targetProjectId: uuid("target_project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    dependencyType: text("dependency_type").notNull(),
    sharedPaths: jsonb("shared_paths").$type<string[]>(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [
    uniqueIndex("project_deps_source_target_type_idx").on(
      t.sourceProjectId,
      t.targetProjectId,
      t.dependencyType,
    ),
    index("project_deps_source_project_id_idx").on(t.sourceProjectId),
    index("project_deps_target_project_id_idx").on(t.targetProjectId),
  ],
);

// --- Context Protocol Tables ---

export const contextEntries = pgTable(
  "context_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    type: contextEntryTypeEnum("type").notNull(),
    title: text("title").notNull(),
    content: text("content").notNull(),
    pinned: boolean("pinned").default(false),
    relevanceScore: real("relevance_score").default(1.0),
    decayRate: real("decay_rate").default(0.01),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index("context_entries_project_id_idx").on(t.projectId),
    index("context_entries_type_idx").on(t.type),
    index("context_entries_pinned_idx").on(t.pinned),
  ],
);

// --- Feedback Tables ---

export const feedbackItems = pgTable(
  "feedback_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
    source: feedbackSourceEnum("source").notNull(),
    sourceMessageId: text("source_message_id"),
    authorName: text("author_name"),
    authorId: text("author_id"),
    rawContent: text("raw_content").notNull(),
    processedContent: text("processed_content"),
    category: text("category"),
    priority: taskPriorityEnum("priority"),
    status: feedbackStatusEnum("status").default("new"),
    linkedTaskId: uuid("linked_task_id").references(() => tasks.id, { onDelete: "set null" }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index("feedback_items_project_id_idx").on(t.projectId),
    index("feedback_items_source_idx").on(t.source),
    index("feedback_items_status_idx").on(t.status),
    index("feedback_items_linked_task_id_idx").on(t.linkedTaskId),
  ],
);

// --- Approval Tables ---

export const approvalGates = pgTable(
  "approval_gates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
    taskId: uuid("task_id").references(() => tasks.id, { onDelete: "set null" }),
    gateType: text("gate_type").notNull(),
    status: approvalStatusEnum("status").default("pending"),
    requestedBy: text("requested_by").notNull(),
    reviewedBy: text("reviewed_by"),
    context: jsonb("context").$type<Record<string, unknown>>(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index("approval_gates_project_id_idx").on(t.projectId),
    index("approval_gates_task_id_idx").on(t.taskId),
    index("approval_gates_status_idx").on(t.status),
  ],
);

// --- Agent Replay Tables ---

export const agentSessionsExtended = pgTable(
  "agent_sessions_extended",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => agentSessions.id, { onDelete: "cascade" }),
    agentType: text("agent_type"),
    contextSnapshot: jsonb("context_snapshot").$type<Record<string, unknown>>(),
    filesModified: jsonb("files_modified").$type<string[]>(),
    toolCalls: jsonb("tool_calls").$type<Record<string, unknown>[]>(),
    costData: jsonb("cost_data").$type<Record<string, unknown>>(),
    outcome: text("outcome"),
    learnings: text("learnings"),
    duration: integer("duration"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index("agent_sessions_ext_session_id_idx").on(t.sessionId),
    index("agent_sessions_ext_agent_type_idx").on(t.agentType),
  ],
);

// --- Autonomy Learning Tables ---

export const autonomyPatterns = pgTable(
  "autonomy_patterns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "cascade" }),
    patternType: text("pattern_type").notNull(),
    patternValue: text("pattern_value").notNull(),
    autoApproveRate: real("auto_approve_rate").default(0.0),
    totalOccurrences: integer("total_occurrences").default(0),
    approvedCount: integer("approved_count").default(0),
    rejectedCount: integer("rejected_count").default(0),
    lastOccurrence: timestamp("last_occurrence", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index("autonomy_patterns_project_id_idx").on(t.projectId),
    index("autonomy_patterns_pattern_type_idx").on(t.patternType),
  ],
);

// --- Project DNA, Context, Feedback, Approvals, Replay, Autonomy inferred types ---

export type ProjectDna = typeof projectDna.$inferSelect;
export type NewProjectDna = typeof projectDna.$inferInsert;
export type DnaDecision = typeof dnaDecisions.$inferSelect;
export type NewDnaDecision = typeof dnaDecisions.$inferInsert;
export type ProjectDependency = typeof projectDependencies.$inferSelect;
export type NewProjectDependency = typeof projectDependencies.$inferInsert;
export type ContextEntry = typeof contextEntries.$inferSelect;
export type NewContextEntry = typeof contextEntries.$inferInsert;
export type FeedbackItem = typeof feedbackItems.$inferSelect;
export type NewFeedbackItem = typeof feedbackItems.$inferInsert;
export type ApprovalGate = typeof approvalGates.$inferSelect;
export type NewApprovalGate = typeof approvalGates.$inferInsert;
export type AgentSessionExtended = typeof agentSessionsExtended.$inferSelect;
export type NewAgentSessionExtended = typeof agentSessionsExtended.$inferInsert;
export type AutonomyPattern = typeof autonomyPatterns.$inferSelect;
export type NewAutonomyPattern = typeof autonomyPatterns.$inferInsert;
