import type { AgentHandle, HealthStatus, Project, Task } from "./types.js";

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
    update: (id: string, data: Partial<Task>) =>
      request<Task>(`/tasks/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
  },
  agents: {
    list: () => request<AgentHandle[]>("/agents"),
  },
};
