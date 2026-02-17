import type { FennecContext } from "./types.js";

export class FennecAPIClient {
  private ctx: FennecContext;

  constructor(ctx: FennecContext) {
    this.ctx = ctx;
  }

  private async request<T>(path: string, options?: RequestInit): Promise<T> {
    const url = `${this.ctx.apiUrl}${path}`;
    const res = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.ctx.token}`,
        ...options?.headers,
      },
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "Unknown error");
      throw new Error(`API error ${res.status}: ${text}`);
    }

    return res.json() as Promise<T>;
  }

  async getThread(threadId: string) {
    return this.request<{ data: Record<string, unknown> }>(
      `/threads/${threadId}`,
    );
  }

  async getProject(projectId: string) {
    return this.request<{ data: Record<string, unknown> }>(
      `/projects/${projectId}`,
    );
  }

  async getWorkspace(workspaceId: string) {
    return this.request<{ data: Record<string, unknown> }>(
      `/workspaces/${workspaceId}`,
    );
  }

  async getSprint(projectId: string, sprintId: string) {
    return this.request<{ data: Record<string, unknown> }>(
      `/projects/${projectId}/sprints/${sprintId}`,
    );
  }

  async listTasks(projectId: string, params?: Record<string, string>) {
    const query = params ? "?" + new URLSearchParams(params).toString() : "";
    return this.request<{ data: Record<string, unknown>[] }>(
      `/projects/${projectId}/tasks${query}`,
    );
  }

  async createTask(projectId: string, data: Record<string, unknown>) {
    return this.request<{ data: Record<string, unknown> }>(
      `/projects/${projectId}/tasks`,
      {
        method: "POST",
        body: JSON.stringify(data),
      },
    );
  }

  async updateTask(
    projectId: string,
    taskId: string,
    data: Record<string, unknown>,
  ) {
    return this.request<{ data: Record<string, unknown> }>(
      `/projects/${projectId}/tasks/${taskId}`,
      {
        method: "PUT",
        body: JSON.stringify(data),
      },
    );
  }

  async sendMessage(threadId: string, content: string) {
    return this.request<{ data: Record<string, unknown> }>(
      `/threads/${threadId}/messages`,
      {
        method: "POST",
        body: JSON.stringify({ content, role: "assistant" }),
      },
    );
  }

  async createSprint(projectId: string, data: Record<string, unknown>) {
    return this.request<{ data: Record<string, unknown> }>(
      `/projects/${projectId}/sprints`,
      {
        method: "POST",
        body: JSON.stringify(data),
      },
    );
  }

  async startSprint(projectId: string, sprintId: string) {
    return this.request<{ data: Record<string, unknown> }>(
      `/projects/${projectId}/sprints/${sprintId}/start`,
      {
        method: "POST",
      },
    );
  }

  async listSprints(projectId: string, params?: Record<string, string>) {
    const query = params ? "?" + new URLSearchParams(params).toString() : "";
    return this.request<{ data: Record<string, unknown>[] }>(
      `/projects/${projectId}/sprints${query}`,
    );
  }
}
