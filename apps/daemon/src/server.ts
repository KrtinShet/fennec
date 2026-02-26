import { Hono } from "hono";
import { cors } from "hono/cors";
import { serve } from "@hono/node-server";
import { createNodeWebSocket } from "@hono/node-ws";
import { EventBus, PluginLoader, createRemediationEngine } from "@fennec/core";
import type { AgentPlugin, WorkspacePlugin, ScmPlugin, RemediationConfig } from "@fennec/core";
import { createTaskExecutor, createContextBuilder, type TaskExecutor } from "./executor/index.js";
import { loadConfig, type DaemonConfig } from "./config.js";
import { createLogger } from "./logger.js";
import { Lifecycle } from "./lifecycle.js";
import { Scheduler } from "./scheduler.js";
import { authMiddleware, errorHandler } from "./middleware/index.js";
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
  setupEventStreaming,
  createClientTracker,
} from "./routes/index.js";
import type { ProjectStore } from "./routes/projects.js";
import type { TaskStoreRoutes } from "./routes/tasks.js";
import type { AgentManager } from "./routes/agents.js";
import type { DiagramStore } from "./routes/diagrams.js";
import type { CostStoreRoutes } from "./routes/costs.js";
import type { DecisionStore } from "./routes/decisions.js";
import type { KnowledgeSearchStore } from "./routes/knowledge.js";
import type { EventStoreRoutes } from "./routes/event-api.js";
import { DrizzleProjectStore, DrizzleTaskStore, DrizzleDiagramStore, DrizzleCostStore, DrizzleDecisionStore, DrizzleKnowledgeSearchStore, DrizzleEventStore, PluginAgentManager } from "./stores/index.js";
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
  const agentManager = deps?.agentManager ?? (deps?.agentPlugin ? new PluginAgentManager(deps.agentPlugin) : undefined);

  // Wire scheduler to task store if available
  if (taskStore && "listPendingTasks" in taskStore) {
    scheduler.setStore(taskStore as DrizzleTaskStore);
  }

  const app = new Hono();
  const { injectWebSocket, upgradeWebSocket } = createNodeWebSocket({ app });

  // WebSocket event stream (set up early so clientCount is available for health)
  const eventStream = setupEventStreaming(eventBus, log);

  // Global middleware
  app.use("/*", cors());
  app.use("/*", errorHandler(log));
  app.use("/*", authMiddleware(config));

  // Health route (always available — auth is skipped for /api/health)
  app.route(
    "",
    healthRoutes({
      lifecycle,
      activeAgentCount: () => agentManager?.listAgents().length ?? 0,
      wsClientCount: () => eventStream.clientCount(),
    }),
  );

  // Task executor — created when agent + workspace plugins are available
  let taskExecutor: TaskExecutor | undefined;
  const workspacePlugin = deps?.pluginLoader?.get("workspace") as WorkspacePlugin | undefined;
  const scmPluginInstance = deps?.pluginLoader?.get("scm") as ScmPlugin | undefined;

  if (deps?.agentPlugin && workspacePlugin && projectStore && taskStore) {
    taskExecutor = createTaskExecutor({
      eventBus,
      agentPlugin: deps.agentPlugin,
      workspacePlugin,
      scmPlugin: scmPluginInstance,
      projectStore,
      taskStore,
      costStore: costStore && "createCostEvent" in costStore
        ? costStore as typeof costStore & { createCostEvent: (data: { sessionId: string; inputTokens: number; outputTokens: number; cost: string; model: string }) => Promise<unknown> }
        : undefined,
      contextBuilder: createContextBuilder(),
    });
  }

  // Data routes — mounted only when stores are available
  if (projectStore) app.route("", projectRoutes(projectStore));
  if (taskStore) app.route("", taskRoutes(taskStore, taskExecutor));
  if (agentManager) app.route("", agentRoutes(agentManager));
  if (diagramStore) app.route("", diagramRoutes(diagramStore));
  if (costStore) app.route("", costRoutes(costStore));
  if (decisionStore) app.route("", decisionRoutes(decisionStore));
  if (knowledgeSearchStore) app.route("", knowledgeRoutes(knowledgeSearchStore));
  if (eventStore) app.route("", eventApiRoutes(eventStore));

  // Auto-remediation engine — listens for ci.failed and review.commented
  const remediation = deps?.pluginLoader
    ? createRemediationEngine(eventBus, deps.pluginLoader, deps?.remediationConfig)
    : undefined;

  // WebSocket upgrade handler with ping/pong and subscription support
  const tracker = createClientTracker(eventStream, log);

  app.get(
    "/ws/events",
    upgradeWebSocket(() => ({
      onOpen: tracker.onOpen,
      onMessage: tracker.onMessage,
      onClose: tracker.onClose,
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
    taskExecutor,
    injectWebSocket,

    async start() {
      await lifecycle.start();

      lifecycle.onShutdown(async () => {
        remediation?.stop();
        scheduler.stop();
        eventStream.shutdown();
      });

      remediation?.start();
      scheduler.start();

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

  // Wire plugin loader + register available plugins
  const pluginLoader = new PluginLoader();

  try {
    const agentPlugin = await import("@fennec/plugin-agent-claude-code");
    pluginLoader.register(agentPlugin.manifest, agentPlugin);
    deps.agentPlugin = pluginLoader.get("agent");
  } catch {
    // Agent plugin not available
  }

  try {
    const workspacePlugin = await import("@fennec/plugin-workspace-worktree");
    pluginLoader.register(workspacePlugin.manifest, workspacePlugin);
  } catch {
    // Workspace plugin not available
  }

  try {
    const scmPlugin = await import("@fennec/plugin-scm-github");
    pluginLoader.register(scmPlugin.manifest, scmPlugin);
  } catch {
    // SCM plugin not available
  }

  if (pluginLoader.listPlugins().length > 0) {
    deps.pluginLoader = pluginLoader;
  }

  const daemon = await createDaemon(config, deps);
  await daemon.start();
}
