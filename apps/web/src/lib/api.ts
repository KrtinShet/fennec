import type { AgentHandle, CostBreakdownItem, CostSummary, Diagram, HealthStatus, Project, Task } from "./types.js";

const BASE = "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`${res.status} ${res.statusText}: ${body}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<HealthStatus>("/health"),
  projects: {
    list: () => request<Project[]>("/projects"),
    get: (id: string) => request<Project>(`/projects/${id}`),
    create: (data: { name: string; path: string }) =>
      request<Project>("/projects", {
        method: "POST",
        body: JSON.stringify(data),
      }),
  },
  tasks: {
    list: (params?: { projectId?: string; status?: string }) => {
      const qs = new URLSearchParams();
      if (params?.projectId) qs.set("projectId", params.projectId);
      if (params?.status) qs.set("status", params.status);
      const query = qs.toString();
      return request<Task[]>(`/tasks${query ? `?${query}` : ""}`);
    },
    get: (id: string) => request<Task>(`/tasks/${id}`),
    create: (data: { projectId: string; title: string; description?: string; priority?: string }) =>
      request<Task>("/tasks", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: string, data: Partial<Task>) =>
      request<Task>(`/tasks/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
  },
  agents: {
    list: () => request<AgentHandle[]>("/agents"),
    kill: (sessionId: string) =>
      request<{ ok: boolean }>(`/agents/${sessionId}`, { method: "DELETE" }),
  },
  diagrams: {
    list: (projectId?: string) => {
      const qs = projectId ? `?projectId=${projectId}` : "";
      return request<Diagram[]>(`/diagrams${qs}`);
    },
    get: (id: string) => request<Diagram>(`/diagrams/${id}`),
    create: (data: Omit<Diagram, "id" | "createdAt" | "updatedAt">) =>
      request<Diagram>("/diagrams", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: string, data: Partial<Pick<Diagram, "title" | "content" | "type">>) =>
      request<Diagram>(`/diagrams/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      request<{ ok: boolean }>(`/diagrams/${id}`, { method: "DELETE" }),
  },
  costs: {
    summary: () => request<CostSummary>("/costs/summary"),
    breakdown: () => request<CostBreakdownItem[]>("/costs/breakdown"),
  },
};
