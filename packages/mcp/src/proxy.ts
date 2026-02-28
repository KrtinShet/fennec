import type { DaemonClient } from "./types.js";

// ── Types ──────────────────────────────────────────────

type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

interface RouteConfig {
  method: HttpMethod;
  path: (...args: unknown[]) => string;
  query?: (...args: unknown[]) => Record<string, string | undefined>;
  body?: (...args: unknown[]) => unknown;
}

// ── Query string helper ────────────────────────────────

function buildQueryString(params: Record<string, string | undefined>): string {
  const entries = Object.entries(params).filter(
    (entry): entry is [string, string] => entry[1] !== undefined,
  );
  if (entries.length === 0) return "";
  return "?" + entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");
}

// ── Route table ────────────────────────────────────────

const routes: Record<string, Record<string, RouteConfig>> = {
  projects: {
    list: { method: "GET", path: () => "/api/projects" },
    get: { method: "GET", path: (id: unknown) => `/api/projects/${id}` },
    create: {
      method: "POST",
      path: () => "/api/projects",
      body: (data: unknown) => data,
    },
    scan: { method: "POST", path: (id: unknown) => `/api/projects/${id}/scan` },
    decompose: {
      method: "POST",
      path: (id: unknown) => `/api/projects/${id}/decompose`,
      body: (_id: unknown, data: unknown) => data,
    },
    getDecomposition: {
      method: "GET",
      path: (id: unknown, planId: unknown) => `/api/projects/${id}/decompose/${planId}`,
    },
    // onboard and approveDecomposition are composites — handled specially below
  },

  tasks: {
    list: {
      method: "GET",
      path: () => "/api/tasks",
      query: (filter: unknown) => {
        const f = (filter ?? {}) as Record<string, unknown>;
        return {
          projectId: f["projectId"] as string | undefined,
          status: f["status"] as string | undefined,
          priority: f["priority"] as string | undefined,
        };
      },
    },
    get: { method: "GET", path: (id: unknown) => `/api/tasks/${id}` },
    create: {
      method: "POST",
      path: () => "/api/tasks",
      body: (data: unknown) => data,
    },
    update: {
      method: "PATCH",
      path: (id: unknown) => `/api/tasks/${id}`,
      body: (_id: unknown, data: unknown) => data,
    },
    getDependencies: {
      method: "GET",
      path: (id: unknown) => `/api/tasks/${id}/dependencies`,
    },
  },

  ideas: {
    list: {
      method: "GET",
      path: () => "/api/ideas",
      query: (filter: unknown) => {
        const f = (filter ?? {}) as Record<string, unknown>;
        return {
          projectId: f["projectId"] as string | undefined,
          status: f["status"] as string | undefined,
        };
      },
    },
    get: { method: "GET", path: (id: unknown) => `/api/ideas/${id}` },
    create: {
      method: "POST",
      path: () => "/api/ideas",
      body: (data: unknown) => data,
    },
    startElaboration: {
      method: "POST",
      path: (ideaId: unknown) => `/api/ideas/${ideaId}/elaborate`,
      body: (_ideaId: unknown, data: unknown) => data,
    },
    answerElaboration: {
      method: "POST",
      path: (ideaId: unknown, roundId: unknown) =>
        `/api/ideas/${ideaId}/elaboration/${roundId}/answer`,
      body: (_ideaId: unknown, _roundId: unknown, answers: unknown) => ({ answers }),
    },
  },

  proposals: {
    create: {
      method: "POST",
      path: () => "/api/proposals",
      body: (data: unknown) => data,
    },
    submit: { method: "POST", path: (id: unknown) => `/api/proposals/${id}/submit` },
    approve: {
      method: "POST",
      path: (id: unknown) => `/api/proposals/${id}/approve`,
      body: (_id: unknown, reviewNote: unknown) =>
        reviewNote !== undefined ? { reviewNote } : undefined,
    },
    reject: {
      method: "POST",
      path: (id: unknown) => `/api/proposals/${id}/reject`,
      body: (_id: unknown, reviewNote: unknown) => ({ reviewNote }),
    },
  },

  knowledge: {
    search: {
      method: "GET",
      path: () => "/api/knowledge/search",
      query: (query: unknown, options: unknown) => {
        const o = (options ?? {}) as Record<string, unknown>;
        return {
          q: query as string,
          projectId: o["projectId"] as string | undefined,
          limit: o["limit"] !== undefined ? String(o["limit"]) : undefined,
        };
      },
    },
  },

  decisions: {
    list: {
      method: "GET",
      path: () => "/api/decisions",
      query: (filter: unknown) => {
        const f = (filter ?? {}) as Record<string, unknown>;
        return { projectId: f["projectId"] as string | undefined };
      },
    },
    log: {
      method: "POST",
      path: () => "/api/decisions",
      body: (data: unknown) => data,
    },
  },

  status: {
    report: {
      method: "POST",
      path: () => "/api/events",
      body: (data: unknown) => ({
        type: "task.status_report",
        payload: data,
      }),
    },
  },

  activity: {
    list: {
      method: "GET",
      path: () => "/api/events",
      query: (filter: unknown) => {
        const f = (filter ?? {}) as Record<string, unknown>;
        return {
          projectId: f["projectId"] as string | undefined,
          type: f["type"] as string | undefined,
          limit: f["limit"] !== undefined ? String(f["limit"]) : undefined,
        };
      },
    },
  },

  workflows: {
    get: {
      method: "GET",
      path: (params: unknown) => {
        const p = params as Record<string, unknown>;
        if (p["workflowId"]) return `/api/workflows/${p["workflowId"]}`;
        return `/api/workflows/task/${p["taskId"]}`;
      },
    },
  },

  taskGroups: {
    list: {
      method: "GET",
      path: () => "/api/task-groups",
      query: (filter: unknown) => {
        const f = (filter ?? {}) as Record<string, unknown>;
        return {
          projectId: f["projectId"] as string | undefined,
          status: f["status"] as string | undefined,
        };
      },
    },
    create: {
      method: "POST",
      path: () => "/api/task-groups",
      body: (data: unknown) => data,
    },
    addTask: {
      method: "POST",
      path: (groupId: unknown) => `/api/task-groups/${groupId}/tasks`,
      body: (_groupId: unknown, taskId: unknown) => ({ taskId }),
    },
  },

  diagrams: {
    list: {
      method: "GET",
      path: () => "/api/diagrams",
      query: (projectId: unknown) =>
        ({ projectId: projectId as string | undefined }),
    },
    get: { method: "GET", path: (id: unknown) => `/api/diagrams/${id}` },
    create: {
      method: "POST",
      path: () => "/api/diagrams",
      body: (data: unknown) => data,
    },
    update: {
      method: "PATCH",
      path: (id: unknown) => `/api/diagrams/${id}`,
      body: (_id: unknown, data: unknown) => data,
    },
    delete: { method: "DELETE", path: (id: unknown) => `/api/diagrams/${id}` },
  },

  costs: {
    list: {
      method: "GET",
      path: () => "/api/costs",
      query: (filter: unknown) => {
        const f = (filter ?? {}) as Record<string, unknown>;
        return { projectId: f["projectId"] as string | undefined };
      },
    },
    summary: {
      method: "GET",
      path: () => "/api/costs/summary",
      query: (filter: unknown) => {
        const f = (filter ?? {}) as Record<string, unknown>;
        return { projectId: f["projectId"] as string | undefined };
      },
    },
    breakdown: {
      method: "GET",
      path: () => "/api/costs/breakdown",
      query: (projectId: unknown) =>
        ({ projectId: projectId as string | undefined }),
    },
  },

  plugins: {
    list: { method: "GET", path: () => "/api/plugins" },
  },
};

// ── Dispatch helper ────────────────────────────────────

function dispatch(client: DaemonClient, config: RouteConfig, args: unknown[]): Promise<unknown> {
  const path = config.path(...args);
  const query = config.query ? config.query(...args) : undefined;
  const fullPath = query ? path + buildQueryString(query) : path;

  switch (config.method) {
    case "GET":
      return client.get(fullPath);
    case "POST": {
      const body = config.body ? config.body(...args) : undefined;
      return client.post(fullPath, body);
    }
    case "PATCH": {
      const body = config.body ? config.body(...args) : undefined;
      return client.patch(fullPath, body);
    }
    case "DELETE":
      return client.delete(fullPath);
  }
}

// ── Composite methods ──────────────────────────────────

async function onboard(
  client: DaemonClient,
  data: unknown,
): Promise<unknown> {
  const project = await client.post<{ id: string }>("/api/projects", data);
  const scanResult = await client.post(`/api/projects/${project.id}/scan`);
  return { project, scanResult };
}

// ── Proxy type (mirrors api-types.ts declarations) ─────

type Priority = "low" | "medium" | "high";
type TaskStatus = "open" | "assigned" | "in_progress" | "review" | "done" | "closed";
type IdeaStatus = "open" | "elaborating" | "proposal_created" | "completed" | "closed";
type GroupStatus = "open" | "executing" | "completed" | "failed";
type Depth = "minimal" | "standard" | "comprehensive";

export interface FennecProxy {
  projects: {
    list(): Promise<unknown>;
    get(id: string): Promise<unknown>;
    create(data: { name: string; path: string }): Promise<unknown>;
    scan(id: string): Promise<unknown>;
    onboard(data: { name: string; path: string }): Promise<{ project: unknown; scanResult: unknown }>;
    /** Start async decomposition — returns planId immediately, stream via SSE for progress */
    decompose(id: string, data: { intent: string; strategy?: "parallel" | "sequential" | "auto" }): Promise<{ planId: string; status: string }>;
    /** Poll decomposition status. Returns { status: "running" | "completed", plan? } */
    getDecomposition(id: string, planId: string): Promise<{ planId: string; status: string; plan?: unknown }>;
    /** Approve decomposition plan — creates tasks, group, dependencies, and logs decision */
    approveDecomposition(id: string, planId: string): Promise<unknown>;
  };
  tasks: {
    list(filter?: { projectId?: string; status?: TaskStatus; priority?: Priority }): Promise<unknown>;
    get(id: string): Promise<unknown>;
    create(data: { projectId: string; title: string; description?: string; priority?: Priority; groupId?: string; agentPlugin?: string; runtimePlugin?: string; workspacePlugin?: string }): Promise<unknown>;
    update(id: string, data: { status?: TaskStatus; description?: string; priority?: Priority; acceptanceCriteria?: string; agentPlugin?: string; runtimePlugin?: string; workspacePlugin?: string }): Promise<unknown>;
    getDependencies(id: string): Promise<unknown>;
  };
  ideas: {
    list(filter?: { projectId?: string; status?: IdeaStatus }): Promise<unknown>;
    get(id: string): Promise<unknown>;
    create(data: { projectId: string; title: string; content?: string }): Promise<unknown>;
    startElaboration(ideaId: string, data: { depth: Depth; questions: Array<{ text: string; category: string; options: Array<{ id: string; label: string }> }> }): Promise<unknown>;
    answerElaboration(ideaId: string, roundId: string, answers: Array<{ questionId: string; selectedOption?: string; customText?: string }>): Promise<unknown>;
  };
  proposals: {
    create(data: { projectId: string; title: string; description?: string; ideaId?: string }): Promise<unknown>;
    submit(id: string): Promise<unknown>;
    approve(id: string, reviewNote?: string): Promise<unknown>;
    reject(id: string, reviewNote: string): Promise<unknown>;
  };
  knowledge: {
    search(query: string, options?: { projectId?: string; limit?: number }): Promise<unknown>;
  };
  decisions: {
    list(filter?: { projectId?: string }): Promise<unknown>;
    log(data: { projectId: string; title: string; rationale?: string; context?: string }): Promise<unknown>;
  };
  status: {
    report(data: { taskId: string; status: string; percentage?: number; currentStep?: string; blockers?: string[] }): Promise<unknown>;
  };
  activity: {
    list(filter?: { projectId?: string; type?: string; limit?: number }): Promise<unknown>;
  };
  workflows: {
    get(params: { workflowId?: string; taskId?: string }): Promise<unknown>;
  };
  taskGroups: {
    list(filter?: { projectId?: string; status?: GroupStatus }): Promise<unknown>;
    create(data: { projectId: string; title: string; description?: string }): Promise<unknown>;
    addTask(groupId: string, taskId: string): Promise<unknown>;
  };
  diagrams: {
    list(projectId?: string): Promise<unknown>;
    get(id: string): Promise<unknown>;
    create(data: { projectId: string; title: string; type: string; content: string }): Promise<unknown>;
    update(id: string, data: { title?: string; type?: string; content?: string }): Promise<unknown>;
    delete(id: string): Promise<unknown>;
  };
  costs: {
    list(filter?: { projectId?: string }): Promise<unknown>;
    summary(filter?: { projectId?: string }): Promise<unknown>;
    breakdown(projectId?: string): Promise<unknown>;
  };
  plugins: {
    list(): Promise<unknown>;
  };
}

// ── Proxy factory ──────────────────────────────────────

export function createFennecProxy(client: DaemonClient): FennecProxy {
  return new Proxy({} as FennecProxy, {
    get(_target, domain: string) {
      return new Proxy(
        {},
        {
          get(_domainTarget, method: string) {
            // Composite: projects.onboard
            if (domain === "projects" && method === "onboard") {
              return (data: unknown) => onboard(client, data);
            }

            // Composite: projects.approveDecomposition (multi-arg path)
            if (domain === "projects" && method === "approveDecomposition") {
              return (id: unknown, planId: unknown) =>
                client.post(`/api/projects/${id}/decompose/${planId}/approve`);
            }

            // Standard route table dispatch
            const domainRoutes = routes[domain];
            if (!domainRoutes) {
              throw new Error(`Unknown domain: fennec.${domain}`);
            }
            const config = domainRoutes[method];
            if (!config) {
              throw new Error(`Unknown method: fennec.${domain}.${method}`);
            }

            return (...args: unknown[]) => dispatch(client, config, args);
          },
        },
      );
    },
  });
}
