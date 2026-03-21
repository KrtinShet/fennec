import { Command } from "commander";
import { api } from "../client.js";
import { error, info, table, statusColor, chalk } from "../format.js";

interface TimelineEvent {
  id: string;
  sessionId: string;
  taskId: string;
  projectId: string;
  kind: string;
  toolName?: string;
  toolInput?: string;
  status?: string;
  durationMs?: number;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

interface TimelineStats {
  totalTools: number;
  avgDuration: number;
  errorRate: number;
}

export function timelineCommand(): Command {
  const cmd = new Command("timeline").description(
    "View tool-use timeline for agent sessions",
  );

  cmd
    .command("session")
    .description("Show tool-use timeline for a session")
    .argument("<sessionId>", "Session ID")
    .option("-l, --limit <n>", "Number of events to show", "50")
    .option("-o, --offset <n>", "Offset for pagination", "0")
    .option("--stats", "Show session statistics")
    .action(
      async (
        sessionId: string,
        opts: { limit: string; offset: string; stats?: boolean },
      ) => {
        try {
          if (opts.stats) {
            const { data } = await api.get<TimelineStats>(
              `/api/timeline/${sessionId}/stats`,
            );
            const stats = data as TimelineStats;

            console.log(chalk.bold(`Session stats: ${sessionId.slice(0, 8)}`));
            console.log(`  Total tool calls:  ${stats.totalTools}`);
            console.log(`  Avg duration:      ${formatDuration(stats.avgDuration)}`);
            console.log(
              `  Error rate:        ${(stats.errorRate * 100).toFixed(1)}%`,
            );
            return;
          }

          const params = new URLSearchParams();
          params.set("limit", opts.limit);
          params.set("offset", opts.offset);

          const { data } = await api.get<TimelineEvent[]>(
            `/api/timeline/${sessionId}?${params.toString()}`,
          );
          const events = data as TimelineEvent[];

          if (events.length === 0) {
            info("No timeline events found.");
            return;
          }

          table(
            ["Time", "Kind", "Tool", "Input", "Status", "Duration"],
            events.map((e) => [
              formatTime(e.timestamp),
              formatKind(e.kind),
              e.toolName ?? "-",
              e.toolInput ? truncate(e.toolInput, 30) : "-",
              e.status ? statusColor(e.status) : "-",
              e.durationMs != null ? formatDuration(e.durationMs) : "-",
            ]),
          );
        } catch (err) {
          error(err instanceof Error ? err.message : String(err));
          process.exitCode = 1;
        }
      },
    );

  cmd
    .command("project")
    .description("Show project-wide timeline")
    .argument("<projectId>", "Project ID")
    .option("-l, --limit <n>", "Number of events to show", "50")
    .option("-s, --since <iso>", "Only show events since this ISO timestamp")
    .action(
      async (
        projectId: string,
        opts: { limit: string; since?: string },
      ) => {
        try {
          const params = new URLSearchParams();
          params.set("limit", opts.limit);
          if (opts.since) params.set("since", opts.since);

          const { data } = await api.get<TimelineEvent[]>(
            `/api/timeline/project/${projectId}?${params.toString()}`,
          );
          const events = data as TimelineEvent[];

          if (events.length === 0) {
            info("No timeline events found.");
            return;
          }

          table(
            ["Time", "Session", "Kind", "Tool", "Status", "Duration"],
            events.map((e) => [
              formatTime(e.timestamp),
              e.sessionId.slice(0, 8),
              formatKind(e.kind),
              e.toolName ?? "-",
              e.status ? statusColor(e.status) : "-",
              e.durationMs != null ? formatDuration(e.durationMs) : "-",
            ]),
          );
        } catch (err) {
          error(err instanceof Error ? err.message : String(err));
          process.exitCode = 1;
        }
      },
    );

  return cmd;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString();
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60_000).toFixed(1)}m`;
}

function formatKind(kind: string): string {
  switch (kind) {
    case "tool_start":
      return chalk.blue("start");
    case "tool_end":
      return chalk.green("end");
    case "session_start":
      return chalk.cyan("session+");
    case "session_end":
      return chalk.cyan("session-");
    case "error":
      return chalk.red("error");
    case "thinking":
      return chalk.dim("thinking");
    case "file_read":
      return chalk.yellow("read");
    case "file_write":
      return chalk.yellow("write");
    case "command_run":
      return chalk.magenta("cmd");
    case "search":
      return chalk.blue("search");
    case "prompt_submit":
      return chalk.white("prompt");
    case "attention_change":
      return chalk.red("attn");
    default:
      return kind;
  }
}

function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 3) + "..." : s;
}
