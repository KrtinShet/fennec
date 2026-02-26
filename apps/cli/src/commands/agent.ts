import { Command } from "commander";
import { api } from "../client.js";
import { success, error, table, statusColor } from "../format.js";

interface AgentHandle {
  sessionId: string;
  pid?: number;
  taskId?: string;
  activity?: string;
}

export function agentCommand(): Command {
  const cmd = new Command("agent").description("Manage agent sessions");

  cmd
    .command("list")
    .description("List running agents")
    .action(async () => {
      try {
        const { data } = await api.get<AgentHandle[]>("/api/agents");
        const agents = data as AgentHandle[];

        table(
          ["Session ID", "PID", "Activity"],
          agents.map((a) => [
            a.sessionId,
            a.pid != null ? String(a.pid) : "-",
            statusColor(a.activity ?? "unknown"),
          ]),
        );
      } catch (err) {
        error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    });

  cmd
    .command("spawn")
    .description("Spawn a new agent for a task")
    .requiredOption("-t, --task <id>", "Task ID")
    .requiredOption("-w, --workspace <path>", "Workspace path")
    .option("-c, --context <text>", "Task context/prompt", "")
    .action(
      async (opts: {
        task: string;
        workspace: string;
        context: string;
      }) => {
        try {
          const { ok, data } = await api.post<AgentHandle>(
            "/api/agents/spawn",
            {
              taskId: opts.task,
              workspacePath: opts.workspace,
              context: opts.context,
            },
          );
          if (ok) {
            const handle = data as AgentHandle;
            success(
              `Agent spawned (session: ${handle.sessionId}, PID: ${handle.pid ?? "unknown"})`,
            );
          } else {
            error(`Failed to spawn agent: ${JSON.stringify(data)}`);
            process.exitCode = 1;
          }
        } catch (err) {
          error(err instanceof Error ? err.message : String(err));
          process.exitCode = 1;
        }
      },
    );

  cmd
    .command("kill")
    .description("Kill a running agent")
    .argument("<sessionId>", "Agent session ID")
    .action(async (sessionId: string) => {
      try {
        const { ok, data } = await api.del(`/api/agents/${sessionId}`);
        if (ok) {
          success(`Agent ${sessionId} killed`);
        } else {
          error(`Failed to kill agent: ${JSON.stringify(data)}`);
          process.exitCode = 1;
        }
      } catch (err) {
        error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    });

  return cmd;
}
