import type { AgentPlugin, AgentHandle } from "@fennec/core";
import type { AgentManager } from "../routes/agents.js";
import { randomUUID } from "node:crypto";

export class PluginAgentManager implements AgentManager {
  private handles = new Map<string, AgentHandle>();

  constructor(private agentPlugin: AgentPlugin) {}

  listAgents(): AgentHandle[] {
    return [...this.handles.values()];
  }

  async spawn(config: {
    taskId: string;
    workspacePath: string;
    context: string;
  }): Promise<AgentHandle> {
    const sessionId = randomUUID();
    const handle = await this.agentPlugin.spawn({
      sessionId,
      taskId: config.taskId,
      workspacePath: config.workspacePath,
      context: config.context,
    });
    this.handles.set(handle.sessionId, handle);
    return handle;
  }

  async send(sessionId: string, message: string): Promise<void> {
    const handle = this.handles.get(sessionId);
    if (!handle) {
      throw new Error(`No active agent session: ${sessionId}`);
    }
    await this.agentPlugin.send(handle, message);
  }

  async kill(sessionId: string): Promise<void> {
    const handle = this.handles.get(sessionId);
    if (!handle) {
      throw new Error(`No active agent session: ${sessionId}`);
    }
    await this.agentPlugin.kill(handle);
    this.handles.delete(sessionId);
  }
}
