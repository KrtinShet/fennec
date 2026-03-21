import { Command } from "commander";
import { api } from "../client.js";
import { info, table, statusColor, chalk } from "../format.js";

interface HealthData {
  status: string;
  pid: number;
  uptime: number | null;
  activeAgents: number;
}

interface AgentHandle {
  sessionId: string;
  pid?: number;
  taskId?: string;
  activity?: string;
}

interface AttentionEntry {
  sessionId: string;
  taskId: string;
  state: string;
  title: string;
  reason?: string;
}

interface CostSummary {
  totalCost?: number;
  totalTokens?: number;
  inputTokens?: number;
  outputTokens?: number;
}

export function statusCommand(): Command {
  const cmd = new Command("status")
    .description("Show Fennec system overview")
    .action(async () => {
      // 1. Daemon health
      console.log(chalk.bold.underline("Fennec System Status"));
      console.log();

      let health: HealthData | null = null;
      try {
        const res = await api.get<HealthData>("/api/health");
        health = res.data as HealthData;
      } catch {
        console.log(
          chalk.red("  Daemon: ") +
            chalk.red("offline") +
            chalk.dim(" — start with: fennec daemon start"),
        );
        process.exitCode = 1;
        return;
      }

      console.log(
        chalk.bold("  Daemon:  ") + statusColor(health.status) +
          chalk.dim(` (PID ${health.pid})`),
      );
      if (health.uptime !== null) {
        console.log(
          chalk.bold("  Uptime:  ") + formatUptime(health.uptime),
        );
      }
      console.log();

      // 2. Active agents
      console.log(chalk.bold.underline("Active Agents"));
      console.log();
      try {
        const { data } = await api.get<AgentHandle[]>("/api/agents");
        const agents = data as AgentHandle[];

        if (agents.length === 0) {
          info("No active agents.");
        } else {
          table(
            ["Session", "PID", "Task", "Activity"],
            agents.map((a) => [
              a.sessionId.slice(0, 8),
              a.pid != null ? String(a.pid) : "-",
              a.taskId ?? "-",
              statusColor(a.activity ?? "unknown"),
            ]),
          );
        }
      } catch {
        info("Agents endpoint unavailable.");
      }
      console.log();

      // 3. Attention queue
      console.log(chalk.bold.underline("Attention Queue"));
      console.log();
      try {
        const { data } = await api.get<AttentionEntry[]>(
          "/api/attention/needs-input",
        );
        const entries = data as AttentionEntry[];

        if (entries.length === 0) {
          info("No sessions need attention.");
        } else {
          table(
            ["Session", "State", "Title", "Reason"],
            entries.map((e) => [
              e.sessionId.slice(0, 8),
              statusColor(e.state),
              e.title,
              e.reason ?? "-",
            ]),
          );
        }
      } catch {
        info("Attention endpoint unavailable.");
      }
      console.log();

      // 4. Cost summary
      console.log(chalk.bold.underline("Cost Summary"));
      console.log();
      try {
        const { data } = await api.get<CostSummary>("/api/costs/summary");
        const costs = data as CostSummary;

        if (costs.totalCost != null) {
          console.log(
            chalk.bold("  Total cost:    ") +
              chalk.yellow(`$${costs.totalCost.toFixed(4)}`),
          );
        }
        if (costs.totalTokens != null) {
          console.log(
            chalk.bold("  Total tokens:  ") +
              costs.totalTokens.toLocaleString(),
          );
        }
        if (costs.inputTokens != null) {
          console.log(
            chalk.bold("  Input tokens:  ") +
              costs.inputTokens.toLocaleString(),
          );
        }
        if (costs.outputTokens != null) {
          console.log(
            chalk.bold("  Output tokens: ") +
              costs.outputTokens.toLocaleString(),
          );
        }
        if (
          costs.totalCost == null &&
          costs.totalTokens == null
        ) {
          info("No cost data recorded yet.");
        }
      } catch {
        info("Costs endpoint unavailable.");
      }
    });

  return cmd;
}

function formatUptime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins < 60) return `${mins}m ${secs}s`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) return `${hours}h ${remMins}m`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return `${days}d ${remHours}h ${remMins}m`;
}
