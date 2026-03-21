import { Hono } from "hono";
import { cors } from "hono/cors";
import { serve } from "@hono/node-server";
import { createNodeWebSocket } from "@hono/node-ws";
import { EventBus, PluginLoader, createRemediationEngine } from "@fennec/core";
import type { AgentPlugin, WorkspacePlugin, ScmPlugin, RuntimePlugin, RemediationConfig, PRHandle } from "@fennec/core";
import type { PRMonitor } from "./monitors/pr-monitor.js";
import type { SemanticSearch } from "@fennec/knowledge";
import type { KnowledgeIndexerService } from "./services/knowledge-indexer.js";
import { WorkflowEngine } from "@fennec/sdlc";
import { createTaskExecutor, createContextBuilder, detectDefaultBranch, type TaskExecutor, type ExecutorTaskGroupStore } from "./executor/index.js";
import { loadConfig, type DaemonConfig } from "./config.js";
import { createLogger } from "./logger.js";
import { Lifecycle } from "./lifecycle.js";
import { Scheduler } from "./scheduler.js";
import { authMiddleware, requireRole, auditLogger, errorHandler } from "./middleware/index.js";
import type { AuthUser } from "./middleware/auth-context.js";
import {
  healthRoutes,
  projectRoutes,
  taskRoutes,
  agentRoutes,
  diagramRoutes,
  costRoutes,
  decisionRoutes,
  knowledgeRoutes,
  eventApiRoutes,
  ideaRoutes,
  proposalRoutes,
  workflowRoutes,
  chatRoutes,
  taskGroupRoutes,
  pluginRoutes,
  createMissionRoutes,
  skillRoutes,
  observabilityRoutes,
  notificationRoutes,
  prRoutes,
  documentRoutes,
  setupEventStreaming,
  createClientTracker,
  createTerminalHandler,
  authRoutes,
  orgRoutes,
  presenceRoutes,
  auditRoutes,
  inviteRoutes,
  attentionRoutes,
  timelineRoutes,
  roleRoutes,
  budgetRoutes,
  sessionRoutes,
  contextRoutes,
  shellHookRoutes,
  dnaRoutes,
  chatOrchestrateRoutes,
  feedbackRoutes,
  approvalRoutes,
  replayRoutes,
  impactGraphRoutes,
  autonomyRoutes,
  webhookRoutes,
} from "./routes/index.js";
import { createSlackBot } from "./integrations/slack-bot.js";
import { createDiscordBot } from "./integrations/discord-bot.js";
import { createNotificationManager } from "./services/notification-manager.js";
import { SessionManager } from "./services/session-manager.js";
import { BudgetManager } from "./services/budget-manager.js";
import { PresenceService } from "./services/presence-service.js";
import { AttentionService } from "./services/attention-service.js";
import { TimelineService } from "./services/timeline-service.js";
import { InMemoryAttentionStore } from "./stores/attention-store.js";
import { InMemoryTimelineStore } from "./stores/timeline-store.js";
import { SkillScanner } from "./services/skill-scanner.js";
import { SkillRegistry } from "./services/skill-registry.js";
import { RoleConfigService } from "./services/role-config.js";
import { ModelRouter } from "./services/model-router.js";
import { MissionEngine } from "./services/mission-engine.js";
import { OrchestratorBrain } from "./services/orchestrator-brain.js";
import { ValidationRunner } from "./services/validation-runner.js";
import { SkillExtractor } from "./services/skill-extractor.js";
import { CostOptimizer } from "./services/cost-optimizer.js";
import { PtyManager } from "./services/pty-manager.js";
import { NotificationService } from "./services/notification-service.js";
import type { ProjectStore } from "./routes/projects.js";
import type { TaskStoreRoutes } from "./routes/tasks.js";
import type { AgentManager } from "./routes/agents.js";
import type { DiagramStore } from "./routes/diagrams.js";
import type { CostStoreRoutes } from "./routes/costs.js";
import type { DecisionStore } from "./routes/decisions.js";
import type { KnowledgeSearchStore } from "./routes/knowledge.js";
import type { EventStoreRoutes } from "./routes/event-api.js";
import type { IdeaStore } from "./routes/ideas.js";
import type { ProposalStore } from "./routes/proposals.js";
import type { WorkflowStore } from "./routes/workflows.js";
import type { ChatStore } from "./routes/chat.js";
import type { TaskGroupStoreRoutes } from "./routes/task-groups.js";
import { DrizzleProjectStore, DrizzleTaskStore, DrizzleDiagramStore, DrizzleCostStore, DrizzleDecisionStore, DrizzleKnowledgeSearchStore, DrizzleEventStore, PluginAgentManager, DrizzleIdeaStore, DrizzleProposalStore, DrizzleElaborationStore, DrizzleWorkflowStore, DrizzleChatStore, ChatAgentManager, DrizzleAgentSessionStore, DrizzleTaskGroupStore, DrizzleMissionStore, DrizzleSkillStore, DrizzleObservabilityStore, DrizzleNotificationStore, DrizzlePRStore, DrizzleDocumentStore, DrizzleUserStore, DrizzleOrgStore, DrizzleAuditStore, DrizzleInviteStore, DrizzleDNAStore, DrizzleFeedbackStore, DrizzleApprovalStore, DrizzleReplayStore } from "./stores/index.js";
import { createChatOrchestrator } from "./services/chat-orchestrator.js";
import { FeedbackPipeline } from "./services/feedback-pipeline.js";
import { ApprovalService } from "./services/approval-service.js";
import { AgentReplay } from "./services/agent-replay.js";
import { ImpactGraph } from "./services/impact-graph.js";
import { AutonomyLearner } from "./services/autonomy-learner.js";
import { InMemoryDependencyStore } from "./stores/dependency-store.js";
import { InMemoryAutonomyPatternStore } from "./stores/autonomy-pattern-store.js";
import type { UserStore as AuthUserStore } from "./routes/auth.js";
import type { OrgStore as OrgRoutesStore, OrgUserStore } from "./routes/orgs.js";
import type { Database as DbType } from "@fennec/db";

export interface DaemonDeps {
  projectStore?: ProjectStore;
  taskStore?: TaskStoreRoutes;
  agentManager?: AgentManager;
  diagramStore?: DiagramStore;
  costStore?: CostStoreRoutes;
  decisionStore?: DecisionStore;
  knowledgeSearchStore?: KnowledgeSearchStore;
  eventStore?: EventStoreRoutes;
  ideaStore?: IdeaStore;
  proposalStore?: ProposalStore;
  workflowStore?: WorkflowStore;
  chatStore?: ChatStore;
  taskGroupStore?: TaskGroupStoreRoutes;
  userStore?: DrizzleUserStore;
  orgStore?: DrizzleOrgStore;
  db?: DbType;
  agentPlugin?: AgentPlugin;
  pluginLoader?: PluginLoader;
  remediationConfig?: Partial<RemediationConfig>;
}

export async function createDaemon(
  overrides?: Partial<DaemonConfig>,
  deps?: DaemonDeps,
) {
  const config = loadConfig(overrides);
  const log = createLogger(config);
  const eventBus = new EventBus();
  const lifecycle = new Lifecycle(config, log);
  const scheduler = new Scheduler(config, eventBus, log);

  // Resolve stores: explicit deps take precedence, then auto-create from db
  const db = deps?.db;
  const projectStore = deps?.projectStore ?? (db ? new DrizzleProjectStore(db) : undefined);
  const taskStore = deps?.taskStore ?? (db ? new DrizzleTaskStore(db) : undefined);
  const diagramStore = deps?.diagramStore ?? (db ? new DrizzleDiagramStore(db) : undefined);
  const costStore = deps?.costStore ?? (db ? new DrizzleCostStore(db) : undefined);
  const decisionStore = deps?.decisionStore ?? (db ? new DrizzleDecisionStore(db) : undefined);
  const knowledgeSearchStore = deps?.knowledgeSearchStore ?? (db ? new DrizzleKnowledgeSearchStore(db) : undefined);
  const eventStore = deps?.eventStore ?? (db ? new DrizzleEventStore(db) : undefined);
  const ideaStore = deps?.ideaStore ?? (db ? new DrizzleIdeaStore(db) : undefined);
  const proposalStore = deps?.proposalStore ?? (db ? new DrizzleProposalStore(db) : undefined);
  const elaborationStore = db ? new DrizzleElaborationStore(db) : undefined;
  const workflowStore = deps?.workflowStore ?? (db ? new DrizzleWorkflowStore(db) : undefined);
  const chatStore = deps?.chatStore ?? (db ? new DrizzleChatStore(db) : undefined);
  const taskGroupStore = deps?.taskGroupStore ?? (db ? new DrizzleTaskGroupStore(db) : undefined);
  const agentSessionStore = db ? new DrizzleAgentSessionStore(db) : undefined;
  const missionStore = db ? new DrizzleMissionStore(db) : undefined;
  const skillStore = db ? new DrizzleSkillStore(db) : undefined;
  const observabilityStore = db ? new DrizzleObservabilityStore(db) : undefined;
  const notificationStore = db ? new DrizzleNotificationStore(db) : undefined;
  const prStore = db ? new DrizzlePRStore(db) : undefined;
  const documentStore = db ? new DrizzleDocumentStore(db) : undefined;
  const userStore = deps?.userStore ?? (db ? new DrizzleUserStore(db) : undefined);
  const orgStore = deps?.orgStore ?? (db ? new DrizzleOrgStore(db) : undefined);
  const auditStore = db ? new DrizzleAuditStore(db) : undefined;
  const inviteStore = db ? new DrizzleInviteStore(db) : undefined;
  const agentManager = deps?.agentManager ?? (deps?.agentPlugin ? new PluginAgentManager(deps.agentPlugin) : undefined);

  // Presence service — tracks online users and active agents (in-memory, no DB)
  const presenceService = new PresenceService(eventBus);
  presenceService.start();

  // Attention + Timeline services — in-memory with optional store backing
  const attentionStore = new InMemoryAttentionStore();
  const timelineStore = new InMemoryTimelineStore();
  const attentionService = new AttentionService(attentionStore);
  const timelineService = new TimelineService(timelineStore);

  // Skill system — scanner + registry
  const skillScanner = new SkillScanner();
  const skillRegistry = skillStore ? new SkillRegistry(skillStore, skillScanner) : undefined;

  // Role config + model router
  const roleConfigService = new RoleConfigService();
  const modelRouter = new ModelRouter(roleConfigService);

  // SDLC workflow engine
  const workflowEngine = new WorkflowEngine(eventBus, log.child({ service: "workflow-engine" }));

  // Wire scheduler to task store if available
  if (taskStore && "listPendingTasks" in taskStore) {
    scheduler.setStore(taskStore as DrizzleTaskStore);
  }

  // Knowledge indexer — indexes events into vector store for semantic search
  let knowledgeIndexer: KnowledgeIndexerService | undefined;
  let semanticSearch: SemanticSearch | undefined;

  const openaiApiKey = process.env["OPENAI_API_KEY"];
  if (openaiApiKey && config.databaseUrl) {
    try {
      const { OpenAIEmbeddingProvider, VectorStore, ContentIndexer, SemanticSearch: SemanticSearchClass } = await import("@fennec/knowledge");
      const postgres = (await import("postgres")).default;
      const sql = postgres(config.databaseUrl);

      const embeddings = new OpenAIEmbeddingProvider({ apiKey: openaiApiKey });
      const vectorStore = new VectorStore(sql);
      await vectorStore.initialize();

      const indexer = new ContentIndexer(embeddings, vectorStore);
      semanticSearch = new SemanticSearchClass(embeddings, vectorStore);

      const { KnowledgeIndexerService: KnowledgeIndexerClass } = await import("./services/knowledge-indexer.js");
      knowledgeIndexer = new KnowledgeIndexerClass(eventBus, indexer, log);
      knowledgeIndexer.start();

      log.info("Knowledge indexer initialized with OpenAI embeddings");
    } catch (err) {
      log.warn({ err }, "Failed to initialize knowledge indexer — continuing without semantic search");
    }
  }

  // Persist all EventBus events to the events table for audit trail
  if (eventStore) {
    eventBus.on("*", (event, data) => {
      void eventStore.createEvent({
        type: event,
        payload: (data && typeof data === "object" ? data : { value: data }) as Record<string, unknown>,
      });
    });
  }

  const app = new Hono();
  const { injectWebSocket, upgradeWebSocket } = createNodeWebSocket({ app });

  // WebSocket event stream (set up early so clientCount is available for health)
  const eventStream = setupEventStreaming(eventBus, log);

  // Global middleware
  app.use("/*", cors());
  app.use("/*", errorHandler(log));
  app.use("/*", auditLogger(log, auditStore));
  app.use("/*", authMiddleware(config));

  // RBAC: guard write endpoints (POST/PATCH/DELETE) with developer+ role
  const rbacDeveloper = requireRole("developer");
  const rbacAdmin = requireRole("admin");
  app.use("/api/projects", async (c, next) => {
    if (c.req.method === "POST" || c.req.method === "PATCH" || c.req.method === "DELETE") {
      return rbacDeveloper(c, next);
    }
    return next();
  });
  app.use("/api/tasks/*", async (c, next) => {
    if (c.req.method === "POST" || c.req.method === "PATCH" || c.req.method === "DELETE") {
      return rbacDeveloper(c, next);
    }
    return next();
  });
  app.use("/api/tasks", async (c, next) => {
    if (c.req.method === "POST") {
      return rbacDeveloper(c, next);
    }
    return next();
  });
  app.use("/api/ideas/*", async (c, next) => {
    if (c.req.method === "POST" || c.req.method === "PATCH" || c.req.method === "DELETE") {
      return rbacDeveloper(c, next);
    }
    return next();
  });
  app.use("/api/ideas", async (c, next) => {
    if (c.req.method === "POST") {
      return rbacDeveloper(c, next);
    }
    return next();
  });
  app.use("/api/proposals/*", async (c, next) => {
    if (c.req.method === "POST" || c.req.method === "PATCH" || c.req.method === "DELETE") {
      return rbacDeveloper(c, next);
    }
    return next();
  });
  app.use("/api/proposals", async (c, next) => {
    if (c.req.method === "POST") {
      return rbacDeveloper(c, next);
    }
    return next();
  });
  app.use("/api/decisions/*", async (c, next) => {
    if (c.req.method === "POST" || c.req.method === "PATCH" || c.req.method === "DELETE") {
      return rbacDeveloper(c, next);
    }
    return next();
  });
  app.use("/api/decisions", async (c, next) => {
    if (c.req.method === "POST") {
      return rbacDeveloper(c, next);
    }
    return next();
  });
  app.use("/api/diagrams/*", async (c, next) => {
    if (c.req.method === "POST" || c.req.method === "PATCH" || c.req.method === "DELETE") {
      return rbacDeveloper(c, next);
    }
    return next();
  });
  app.use("/api/diagrams", async (c, next) => {
    if (c.req.method === "POST") {
      return rbacDeveloper(c, next);
    }
    return next();
  });
  app.use("/api/task-groups/*", async (c, next) => {
    if (c.req.method === "POST" || c.req.method === "PATCH" || c.req.method === "DELETE") {
      return rbacDeveloper(c, next);
    }
    return next();
  });
  app.use("/api/task-groups", async (c, next) => {
    if (c.req.method === "POST") {
      return rbacDeveloper(c, next);
    }
    return next();
  });
  // Org management requires admin+ role
  app.use("/api/orgs/:id/members/*", async (c, next) => {
    if (c.req.method === "POST" || c.req.method === "PATCH" || c.req.method === "DELETE") {
      return rbacAdmin(c, next);
    }
    return next();
  });

  // Health route (always available — auth is skipped for /api/health)
  app.route(
    "",
    healthRoutes({
      lifecycle,
      activeAgentCount: () => agentManager?.listAgents().length ?? 0,
      wsClientCount: () => eventStream.clientCount(),
      authEnabled: config.auth.mode !== "local",
    }),
  );

  // Auth routes (register, login, refresh, me) — mounted early, before data routes
  if (userStore && orgStore) {
    const authUserStoreAdapter: AuthUserStore = {
      getUserByEmail: async (email) => {
        const u = await userStore.getUserByEmail(email);
        if (!u) return null;
        return { id: u.id, email: u.email, name: u.name, passwordHash: u.passwordHash, createdAt: u.createdAt.toISOString(), updatedAt: u.updatedAt.toISOString() };
      },
      getUserById: async (id) => {
        const u = await userStore.getUserById(id);
        if (!u) return null;
        return { id: u.id, email: u.email, name: u.name, passwordHash: u.passwordHash, createdAt: u.createdAt.toISOString(), updatedAt: u.updatedAt.toISOString() };
      },
      createUser: async (data) => {
        const u = await userStore.createUser(data);
        return { id: u.id, email: u.email, name: u.name, passwordHash: u.passwordHash, createdAt: u.createdAt.toISOString(), updatedAt: u.updatedAt.toISOString() };
      },
      getMemberships: async (userId) => {
        const memberships = await orgStore.listUserOrgs(userId);
        return memberships.map(m => ({ orgId: m.orgId, role: m.role as "owner" | "admin" | "developer" | "viewer" }));
      },
    };
    app.route("", authRoutes(authUserStoreAdapter, { jwtSecret: config.auth.jwtSecret! }));
  }

  // Org routes (create, list, members, API keys)
  if (userStore && orgStore) {
    const orgRoutesStoreAdapter: OrgRoutesStore = {
      createOrg: async (data) => {
        const o = await orgStore.createOrg(data);
        return { id: o.id, name: o.name, slug: o.slug ?? "", createdAt: o.createdAt.toISOString(), updatedAt: o.updatedAt.toISOString() };
      },
      getOrg: async (id) => {
        const o = await orgStore.getOrgById(id);
        if (!o) return null;
        return { id: o.id, name: o.name, slug: o.slug ?? "", createdAt: o.createdAt.toISOString(), updatedAt: o.updatedAt.toISOString() };
      },
      listOrgsForUser: async (userId) => {
        const memberships = await orgStore.listUserOrgs(userId);
        const orgs = await Promise.all(memberships.map(m => orgStore.getOrgById(m.orgId)));
        return orgs.filter((o): o is NonNullable<typeof o> => o !== null).map(o => ({
          id: o.id, name: o.name, slug: o.slug ?? "", createdAt: o.createdAt.toISOString(), updatedAt: o.updatedAt.toISOString(),
        }));
      },
      addMember: async (data) => {
        const m = await orgStore.addMember(data);
        return { id: m.id, userId: m.userId, orgId: m.orgId, role: m.role as "owner" | "admin" | "developer" | "viewer", createdAt: m.createdAt.toISOString() };
      },
      getMember: async (orgId, userId) => {
        const m = await orgStore.getMembership(userId, orgId);
        if (!m) return null;
        return { id: m.id, userId: m.userId, orgId: m.orgId, role: m.role as "owner" | "admin" | "developer" | "viewer", createdAt: m.createdAt.toISOString() };
      },
      updateMemberRole: async (orgId, userId, role) => {
        const m = await orgStore.updateMemberRole(userId, orgId, role);
        if (!m) return null;
        return { id: m.id, userId: m.userId, orgId: m.orgId, role: m.role as "owner" | "admin" | "developer" | "viewer", createdAt: m.createdAt.toISOString() };
      },
      removeMember: async (orgId, userId) => orgStore.removeMember(userId, orgId),
      listMembers: async (orgId) => {
        const members = await orgStore.listMembers(orgId);
        return members.map(m => ({ id: m.id, userId: m.userId, orgId: m.orgId, role: m.role as "owner" | "admin" | "developer" | "viewer", createdAt: m.createdAt.toISOString() }));
      },
      createApiKey: async (data) => {
        const k = await userStore.createApiKey(data);
        return { id: k.id, userId: k.userId, orgId: k.orgId, keyHash: k.keyHash, label: k.label, lastUsedAt: k.lastUsedAt?.toISOString() ?? null, createdAt: k.createdAt.toISOString() };
      },
      deleteApiKey: async (id) => userStore.deleteApiKey(id),
      listApiKeys: async (orgId, userId) => {
        const keys = await userStore.listApiKeys(userId);
        return keys.filter(k => k.orgId === orgId).map(k => ({
          id: k.id, userId: k.userId, orgId: k.orgId, label: k.label, lastUsedAt: k.lastUsedAt?.toISOString() ?? null, createdAt: k.createdAt.toISOString(),
        }));
      },
    };
    const orgUserStoreAdapter: OrgUserStore = {
      getUserByEmail: async (email) => {
        const u = await userStore.getUserByEmail(email);
        if (!u) return null;
        return { id: u.id };
      },
      getUserById: async (id) => {
        const u = await userStore.getUserById(id);
        if (!u) return null;
        return { id: u.id, email: u.email, name: u.name };
      },
    };
    app.route("", orgRoutes(orgRoutesStoreAdapter, orgUserStoreAdapter));
  }

  // Presence routes — always available (in-memory, no DB required)
  app.route("", presenceRoutes(presenceService));

  // Audit routes — GET /api/audit for admin users
  if (auditStore) {
    app.route("", auditRoutes(auditStore));
  }

  // Invite routes — org invitations
  if (inviteStore && userStore && orgStore) {
    const inviteOrgAdapter = {
      addMember: (data: { orgId: string; userId: string; role: string }) =>
        orgStore.addMember(data as { orgId: string; userId: string; role: "owner" | "admin" | "developer" | "viewer" }),
      getMember: (orgId: string, userId: string) =>
        orgStore.getMembership(userId, orgId),
      getOrg: async (id: string) => {
        const o = await orgStore.getOrgById(id);
        if (!o) return null;
        return { id: o.id, name: o.name, slug: o.slug ?? "" };
      },
    };
    const inviteUserAdapter = {
      getUserByEmail: async (email: string) => {
        const u = await userStore.getUserByEmail(email);
        if (!u) return null;
        return { id: u.id };
      },
      getUserById: async (id: string) => {
        const u = await userStore.getUserById(id);
        if (!u) return null;
        return { id: u.id, name: u.name };
      },
    };
    app.route("", inviteRoutes(inviteStore, inviteUserAdapter, inviteOrgAdapter));
  }

  // Task executor — created when agent + workspace plugins are available
  let taskExecutor: TaskExecutor | undefined;
  const workspacePlugin = deps?.pluginLoader?.getOptional("workspace") as WorkspacePlugin | undefined;
  const scmPluginInstance = deps?.pluginLoader?.getOptional("scm") as ScmPlugin | undefined;
  const runtimePluginInstance = deps?.pluginLoader?.getOptional("runtime") as RuntimePlugin | undefined;

  if (deps?.agentPlugin && workspacePlugin && projectStore && taskStore) {
    taskExecutor = createTaskExecutor({
      eventBus,
      agentPlugin: deps.agentPlugin,
      runtimePlugin: runtimePluginInstance,
      workspacePlugin,
      scmPlugin: scmPluginInstance,
      pluginLoader: deps.pluginLoader,
      projectStore,
      taskStore,
      log,
      costStore: costStore && "createCostEvent" in costStore
        ? costStore as typeof costStore & { createCostEvent: (data: { sessionId: string; inputTokens: number; outputTokens: number; cost: string; model: string }) => Promise<unknown> }
        : undefined,
      agentSessionStore,
      taskGroupStore: taskGroupStore as ExecutorTaskGroupStore | undefined,
      contextBuilder: createContextBuilder(semanticSearch, skillRegistry, skillStore ? {
        onSkillsInjected: (taskId, skillIds) => {
          for (const skillId of skillIds) {
            void skillStore!.recordInvocation({
              skillId,
              taskId,
              invocationType: "auto",
              success: true,
            });
          }
          void eventBus.emit("task.status_changed", {
            taskId,
            from: "building_context",
            to: "building_context",
          });
        },
      } : undefined, log.child({ service: "context-builder" })),
      agentRegistry: agentManager && "register" in agentManager
        ? agentManager as typeof agentManager & { register: (h: { sessionId: string; pid?: number }) => void; unregister: (id: string) => void }
        : undefined,
    });
  }

  // Wire scheduler to task executor so pending tasks auto-execute
  if (taskExecutor) {
    const { ExecutorPool } = await import("./executor/executor-pool.js");
    scheduler.setAgentPool(new ExecutorPool(taskExecutor));
  }

  // Orchestrator brain — LLM-driven adaptive decision-making
  const orchestratorBrain = new OrchestratorBrain({
    model: roleConfigService.getRole("orchestrator").model ?? "sonnet",
    maxRetries: 2,
    log: log.child({ service: "orchestrator-brain" }),
  });

  // Validation runner — merges worktrees and runs build/test at milestone boundaries
  const validationRunner = projectStore && missionStore
    ? new ValidationRunner({
        projectStore: projectStore as { getProject(id: string): Promise<{ id: string; repoPath: string; config: Record<string, unknown> | null } | null> },
        missionStore,
        log: log.child({ service: "validation-runner" }),
      })
    : undefined;

  // Skill extractor — learns from completed tasks to propose new skills
  let skillExtractor: SkillExtractor | undefined;
  if (skillStore && taskStore) {
    skillExtractor = new SkillExtractor({
      eventBus: eventBus as unknown as import("./services/skill-extractor.js").EventBusLike,
      skillStore: {
        list: async (filter) => {
          const skills = await skillStore.list(filter);
          return skills.map(s => ({
            id: s.id,
            name: s.name,
            tags: s.tags,
            effectiveness: parseFloat(s.effectiveness) || 0.5,
            autoInvocable: s.autoInvocable,
          }));
        },
        create: async (data) => skillStore.create(data),
        update: async (id, data) => { await skillStore.update(id, data); },
        getInvocations: async (skillId) => skillStore.getInvocations(skillId),
      },
      taskStore: taskStore as { getTask(id: string): Promise<{ id: string; projectId: string; title: string; description: string | null; status: string } | null> },
      model: roleConfigService.getRole("researcher").model ?? "haiku",
    });
    skillExtractor.start();
  }

  // Cost optimizer — per-role cost tracking and budget enforcement
  const costOptimizer = costStore && "listCostEvents" in costStore
    ? new CostOptimizer({
        costStore: {
          list: async (filter) => (costStore as DrizzleCostStore).listCostEvents(filter),
          summary: async (filter) => (costStore as DrizzleCostStore).getSummary(filter),
        },
        eventBus: eventBus as unknown as import("./services/cost-optimizer.js").EventBusLike,
      })
    : undefined;

  // Mission engine — orchestrates multi-milestone missions
  let missionEngine: MissionEngine | undefined;
  if (missionStore && taskStore) {
    missionEngine = new MissionEngine({
      missionStore,
      taskStore: taskStore as { getTask(id: string): Promise<{ id: string; status: string; title?: string; description?: string | null; priority?: string } | null> },
      eventBus,
      executeTask: taskExecutor
        ? async (taskId: string) => { void taskExecutor!.execute(taskId); }
        : undefined,
      orchestratorBrain,
      validationRunner,
      taskCreator: taskStore
        ? {
            create: async (data) => {
              const created = await (taskStore as DrizzleTaskStore).createTask({
                projectId: data.projectId,
                title: data.title,
                description: data.description ?? null,
                priority: (data.priority ?? "medium") as "low" | "medium" | "high",
              });
              return { id: created.id };
            },
          }
        : undefined,
      decisionStore: decisionStore
        ? {
            log: async (data) => {
              await (decisionStore as { createDecision: (d: { projectId: string; title: string; rationale: string | null; alternatives: string | null }) => Promise<unknown> }).createDecision({
                projectId: data.projectId,
                title: data.title,
                rationale: data.rationale ?? null,
                alternatives: null,
              });
            },
          }
        : undefined,
    });
  }

  // Observability service — records stage timings from EventBus events
  if (observabilityStore) {
    try {
      const { ObservabilityService } = await import("./services/observability.js");
      const observabilitySvc = new ObservabilityService({ eventBus, store: observabilityStore });
      void observabilitySvc.start();
    } catch {
      // ObservabilityService not yet available — skip gracefully
    }
  }

  // Notification service — creates in-app notifications from EventBus events
  let notificationService: NotificationService | undefined;
  if (notificationStore) {
    notificationService = new NotificationService(notificationStore, eventBus, log.child({ service: "notification" }));
    notificationService.start();
  }

  // PR Monitor — polls GitHub for CI failures and review changes
  let prMonitor: PRMonitor | undefined;
  if (scmPluginInstance) {
    const { PRMonitor: PRMonitorClass } = await import("./monitors/pr-monitor.js");
    prMonitor = new PRMonitorClass(eventBus, scmPluginInstance, log);
  }

  // Task decomposer — requires pluginLoader + stores for AI-powered task decomposition
  let decomposer: import("./services/task-decomposer.js").TaskDecomposer | undefined;
  if (deps?.pluginLoader && projectStore && taskStore && taskGroupStore && decisionStore) {
    const { createTaskDecomposer } = await import("./services/task-decomposer.js");
    decomposer = createTaskDecomposer({
      pluginLoader: deps.pluginLoader,
      projectStore,
      taskStore: taskStore as DrizzleTaskStore,
      taskGroupStore: taskGroupStore as DrizzleTaskGroupStore,
      decisionStore,
      knowledgeSearch: semanticSearch,
      proposalStore: proposalStore as import("./services/task-decomposer.js").DecomposerProposalStore | undefined,
      elaborationStore,
      log,
      onDecisionCreated: knowledgeIndexer
        ? (d) => { void knowledgeIndexer!.indexDecision(d); }
        : undefined,
    });
  }

  // Data routes — mounted only when stores are available
  if (projectStore) app.route("", projectRoutes(projectStore, decomposer));
  if (taskStore) app.route("", taskRoutes(taskStore, taskExecutor, agentSessionStore));
  if (agentManager) app.route("", agentRoutes(agentManager));
  if (diagramStore) app.route("", diagramRoutes(diagramStore));
  if (costStore) app.route("", costRoutes(costStore));
  if (decisionStore) {
    app.route("", decisionRoutes(decisionStore, (decision) => {
      if (knowledgeIndexer) {
        void knowledgeIndexer.indexDecision(decision);
      }
    }));
  }
  if (knowledgeSearchStore) app.route("", knowledgeRoutes(knowledgeSearchStore));
  if (eventStore) app.route("", eventApiRoutes(eventStore));
  if (ideaStore && elaborationStore) app.route("", ideaRoutes(ideaStore, elaborationStore, proposalStore, eventBus));
  if (proposalStore) app.route("", proposalRoutes(proposalStore, eventBus));
  if (workflowStore) app.route("", workflowRoutes(workflowStore, workflowEngine));
  if (taskGroupStore) app.route("", taskGroupRoutes(taskGroupStore, taskExecutor));
  // Chat routes with optional agent bridge — pass agent registry for unified /api/agents visibility
  const chatAgentRegistry = agentManager && "register" in agentManager
    ? agentManager as typeof agentManager & { register: (h: { sessionId: string; pid?: number }) => void; unregister: (id: string) => void }
    : undefined;
  const chatAgentManager = chatStore ? new ChatAgentManager(chatStore, undefined, chatAgentRegistry, runtimePluginInstance, deps?.agentPlugin, deps?.pluginLoader) : undefined;
  if (chatStore) app.route("", chatRoutes(chatStore, chatAgentManager));
  if (deps?.pluginLoader) app.route("", pluginRoutes(deps.pluginLoader));
  if (skillStore && skillRegistry) app.route("", skillRoutes({ skillStore, skillRegistry }));
  if (missionStore && missionEngine) app.route("", createMissionRoutes({ missionStore, missionEngine }));
  if (observabilityStore) app.route("", observabilityRoutes(observabilityStore));
  if (notificationStore) app.route("", notificationRoutes(notificationStore));
  if (prStore) {
    const { execSync } = await import("node:child_process");
    const shellExec = async (command: string) => {
      try {
        const stdout = execSync(command, { encoding: "utf-8", timeout: 30_000 });
        return { stdout, stderr: "", exitCode: 0 };
      } catch (err: unknown) {
        const e = err as { stdout?: string; stderr?: string; status?: number };
        return { stdout: e.stdout ?? "", stderr: e.stderr ?? "", exitCode: e.status ?? 1 };
      }
    };
    app.route("", prRoutes(prStore, shellExec));
  }
  if (documentStore) app.route("", documentRoutes(documentStore));

  // Attention + Timeline routes — always available (in-memory, no DB required)
  app.route("", attentionRoutes(attentionService));
  app.route("", timelineRoutes(timelineService));

  // New v2 routes — roles, budgets, sessions, context, shell hooks
  const sessionManager = new SessionManager();
  const budgetManager = new BudgetManager();
  app.route("", roleRoutes());
  app.route("", budgetRoutes(budgetManager));
  app.route("", sessionRoutes(sessionManager));
  app.route("", contextRoutes());
  app.route("", shellHookRoutes({ timelineService, attentionService }));

  // --- AutoDev services and routes ---

  // DNA store + routes
  const dnaStore = db ? new DrizzleDNAStore(db) : undefined;
  if (dnaStore && projectStore && taskStore) {
    app.route("", dnaRoutes(dnaStore, projectStore, taskStore));
  }

  // Chat Orchestrator — natural language interface
  if (projectStore && taskStore) {
    const chatOrchestrator = createChatOrchestrator({
      projectStore: projectStore as unknown as { list(): Promise<Array<{ id: string; name: string; description?: string; repoPath: string }>> },
      taskStore: taskStore as unknown as { list(filter?: { projectId?: string }): Promise<unknown[]>; create(data: unknown): Promise<unknown> },
      agentSessionStore: agentSessionStore as { list(filter?: Record<string, unknown>): Promise<unknown[]> } | undefined,
      eventBus,
    });
    app.route("", chatOrchestrateRoutes(chatOrchestrator));
  }

  // Feedback pipeline
  const feedbackStore = new DrizzleFeedbackStore();
  const feedbackPipeline = new FeedbackPipeline({ feedbackStore, eventBus: eventBus as unknown as import("./services/feedback-pipeline.js").EventBusLike });
  app.route("", feedbackRoutes(feedbackStore, feedbackPipeline));

  // Integration bots (Slack, Discord)
  const slackBot = config.slackSigningSecret || config.slackBotToken
    ? createSlackBot(
        {
          signingSecret: config.slackSigningSecret,
          botToken: config.slackBotToken,
          feedbackChannels: config.slackFeedbackChannels,
          projectMapping: config.slackProjectMapping,
        },
        {
          feedbackPipeline,
          eventBus: eventBus as unknown as { emit(event: string, data: unknown): void },
          log: log.child({ service: "slack-bot" }) as unknown as { info(msg: string, ...args: unknown[]): void; error(msg: string, ...args: unknown[]): void; warn(msg: string, ...args: unknown[]): void },
        },
      )
    : undefined;

  const discordBot = config.discordWebhookUrl || config.discordBotToken
    ? createDiscordBot(
        {
          webhookUrl: config.discordWebhookUrl,
          botToken: config.discordBotToken,
          guildId: config.discordGuildId,
          feedbackChannels: config.discordFeedbackChannels,
          projectMapping: config.discordProjectMapping,
        },
        {
          feedbackPipeline: feedbackPipeline as unknown as { ingest(feedback: import("./services/feedback-pipeline.js").RawFeedback): Promise<import("./services/feedback-pipeline.js").ProcessedFeedback> },
          eventBus: eventBus as unknown as { emit(event: string, data: unknown): void; on(event: string, handler: (data: unknown) => void): void },
          log: log.child({ service: "discord-bot" }) as unknown as { info(msg: string, ...args: unknown[]): void; error(msg: string, ...args: unknown[]): void },
        },
      )
    : undefined;

  if (discordBot) {
    discordBot.autoWire();
  }

  // Webhook routes (Slack, Discord, GitHub, generic)
  app.route("", webhookRoutes({
    slackBot,
    discordBot,
    feedbackPipeline: feedbackPipeline as unknown as { ingest(feedback: import("./services/feedback-pipeline.js").RawFeedback): Promise<import("./services/feedback-pipeline.js").ProcessedFeedback> },
    log: log.child({ service: "webhooks" }) as unknown as { info(msg: string, ...args: unknown[]): void; error(msg: string, ...args: unknown[]): void; warn(msg: string, ...args: unknown[]): void },
  }));

  // Unified notification manager
  const notificationManager = createNotificationManager({
    slackBot,
    discordBot,
    eventBus: eventBus as unknown as { on(event: string, handler: (data: unknown) => void): void },
  });
  notificationManager.autoWire();

  // Approval service
  const approvalStore = new DrizzleApprovalStore();
  const approvalService = new ApprovalService({ approvalStore, eventBus: eventBus as unknown as import("./services/approval-service.js").EventBusLike });
  app.route("", approvalRoutes(approvalStore, approvalService));

  // Agent replay
  const replayStore = new DrizzleReplayStore();
  const agentReplay = new AgentReplay({ replayStore, eventBus: eventBus as unknown as import("./services/agent-replay.js").EventBusLike });
  agentReplay.autoWire();
  app.route("", replayRoutes(replayStore, agentReplay));

  // Cross-project impact graph
  const dependencyStore = new InMemoryDependencyStore();
  {
    const impactGraph = new ImpactGraph({
      dependencyStore,
      eventBus,
    });
    impactGraph.autoWire();
    app.route("", impactGraphRoutes(impactGraph));
  }

  // Adaptive autonomy learner
  const autonomyPatternStore = new InMemoryAutonomyPatternStore();
  const autonomyLearner = new AutonomyLearner({ patternStore: autonomyPatternStore, eventBus });
  autonomyLearner.autoWire();
  app.route("", autonomyRoutes(autonomyLearner, autonomyPatternStore));

  // Auto-remediation engine — listens for ci.failed and review.commented
  const remediationConfig: Partial<RemediationConfig> = {
    ...deps?.remediationConfig,
  };

  // If workspace plugin is available, use it for remediation workspaces
  if (workspacePlugin && projectStore) {
    remediationConfig.resolveWorkspacePath = async (pr: PRHandle) => {
      const projects = await projectStore.listProjects() as Array<{
        id: string;
        repoPath: string;
        config: Record<string, unknown> | null;
      }>;
      const match = projects.find((p) => {
        const cfg = p.config ?? {};
        return cfg["githubOwner"] === pr.owner && cfg["githubRepo"] === pr.repo;
      });

      if (match) {
        const base = await detectDefaultBranch(match.repoPath);
        const ws = await workspacePlugin.create({
          repoPath: match.repoPath,
          taskId: `remediation-${pr.owner}-${pr.repo}-${String(pr.id)}`,
          baseBranch: base,
        });
        return workspacePlugin.getPath(ws);
      }

      // Fallback to /tmp
      return `/tmp/fennec/${pr.owner}/${pr.repo}/${String(pr.id)}`;
    };
  }

  const remediation = deps?.pluginLoader
    ? createRemediationEngine(eventBus, deps.pluginLoader, remediationConfig)
    : undefined;

  // WebSocket upgrade handler with ping/pong and subscription support
  const tracker = createClientTracker(eventStream, log);

  app.get(
    "/ws/events",
    upgradeWebSocket((c) => {
      // Extract orgId from auth context for org-scoped event filtering
      const authUser = c.get("user") as AuthUser | undefined;
      const orgId = authUser?.orgId;
      return {
        onOpen: (evt, ws) => {
          tracker.onOpen(evt, ws, orgId);
        },
        onMessage: tracker.onMessage,
        onClose: tracker.onClose,
      };
    }),
  );

  // Terminal PTY WebSocket
  const ptyManager = new PtyManager();
  const terminalHandler = createTerminalHandler(ptyManager, log);

  app.get(
    "/ws/terminal",
    upgradeWebSocket(() => ({
      onOpen: terminalHandler.onOpen,
      onMessage: terminalHandler.onMessage,
      onClose: terminalHandler.onClose,
    })),
  );

  return {
    app,
    config,
    log,
    eventBus,
    lifecycle,
    scheduler,
    remediation,
    prMonitor,
    taskExecutor,
    workflowEngine,
    missionEngine,
    orchestratorBrain,
    validationRunner,
    modelRouter,
    roleConfigService,
    skillRegistry,
    skillExtractor,
    costOptimizer,
    ptyManager,
    injectWebSocket,

    async start() {
      await lifecycle.start();

      lifecycle.onShutdown(async () => {
        remediation?.stop();
        notificationService?.stop();
        prMonitor?.stop();
        missionEngine?.stop();
        scheduler.stop();
        eventStream.shutdown();
        ptyManager.shutdown();
      });

      remediation?.start();
      prMonitor?.start();
      missionEngine?.start();
      // scheduler.start(); — disabled: tasks stay in 'open' until manually moved

      const server = serve(
        { fetch: app.fetch, port: config.port },
        (info) => {
          log.info({ port: info.port }, "Fennec daemon listening");
        },
      );

      injectWebSocket(server);

      lifecycle.onShutdown(async () => {
        server.close();
      });

      return server;
    },
  };
}

// Direct execution entry point
const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith("/daemon/dist/server.js");

if (isMain) {
  const config = loadConfig();
  const deps: DaemonDeps = {};

  // Wire database if configured
  if (config.databaseUrl) {
    const { createDatabase } = await import("@fennec/db");
    deps.db = createDatabase({ connectionString: config.databaseUrl });
  }

  // Wire plugin loader + register ALL available plugins
  const pluginLoader = new PluginLoader();

  // Load all installed agent plugins
  const AGENT_IMPLS = ["claude-code", "codex", "gemini", "opencode"];
  for (const impl of AGENT_IMPLS) {
    try {
      const mod = await import(`@fennec/agent-${impl}`);
      pluginLoader.register(mod.manifest, mod);
    } catch { /* not installed */ }
  }

  // Load all installed runtime plugins
  const RUNTIME_IMPLS = ["process", "docker", "ssh"];
  for (const impl of RUNTIME_IMPLS) {
    try {
      const mod = await import(`@fennec/runtime-${impl}`);
      pluginLoader.register(mod.manifest, mod);
    } catch { /* not installed */ }
  }

  // Load all installed workspace plugins
  const WORKSPACE_IMPLS = ["worktree", "docker-volume", "tmpdir-clone"];
  for (const impl of WORKSPACE_IMPLS) {
    try {
      const mod = await import(`@fennec/workspace-${impl}`);
      pluginLoader.register(mod.manifest, mod);
    } catch { /* not installed */ }
  }

  // Fixed slots: scm, notifier
  try {
    const scmPlugin = await import("@fennec/scm-github");
    pluginLoader.register(scmPlugin.manifest, scmPlugin);
  } catch { /* not installed */ }

  try {
    const notifierPlugin = await import("@fennec/notifier-desktop");
    pluginLoader.register(notifierPlugin.manifest, notifierPlugin);
  } catch { /* not installed */ }

  // Set defaults from env vars (falls back to first registered if env not set)
  const defaultAgent = process.env["FENNEC_AGENT"] ?? "claude-code";
  const defaultRuntime = process.env["FENNEC_RUNTIME"] ?? "process";
  const defaultWorkspace = process.env["FENNEC_WORKSPACE"] ?? "worktree";

  // setDefault throws if plugin not registered — wrap to gracefully skip
  for (const [slot, name] of [["agent", defaultAgent], ["runtime", defaultRuntime], ["workspace", defaultWorkspace]] as const) {
    if (pluginLoader.has(slot)) {
      try { pluginLoader.setDefault(slot, name); } catch { /* requested default not installed, keep first-registered */ }
    }
  }

  // Set default agent for backward compat
  if (pluginLoader.has("agent")) {
    deps.agentPlugin = pluginLoader.get("agent");
  }

  if (pluginLoader.listPlugins().length > 0) {
    deps.pluginLoader = pluginLoader;
  }

  const daemon = await createDaemon(config, deps);
  await daemon.start();
}
