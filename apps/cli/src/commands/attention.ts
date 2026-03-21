import { Command } from "commander";
import { api } from "../client.js";
import { success, error, info, table, statusColor, chalk } from "../format.js";

interface AttentionEntry {
  sessionId: string;
  taskId: string;
  projectId: string;
  state: string;
  title: string;
  reason?: string;
  updatedAt: string;
}

export function attentionCommand(): Command {
  const cmd = new Command("attention").description(
    "View agent sessions needing attention",
  );

  cmd
    .command("list", { isDefault: true })
    .description("Show sessions needing input")
    .option("-a, --all", "Show all sessions, not just those needing attention")
    .option("-w, --watch", "Watch mode (updates every 2s)")
    .action(async (opts: { all?: boolean; watch?: boolean }) => {
      const fetchAndDisplay = async (): Promise<void> => {
        const path = opts.all ? "/api/attention" : "/api/attention/needs-input";
        const { data } = await api.get<AttentionEntry[]>(path);
        const entries = data as AttentionEntry[];

        if (opts.watch) {
          // Clear screen for watch mode
          process.stdout.write("\x1b[2J\x1b[H");
          console.log(
            chalk.dim(`Attention monitor — ${new Date().toLocaleTimeString()}`),
          );
          console.log();
        }

        if (entries.length === 0) {
          info(
            opts.all
              ? "No active sessions."
              : "No sessions need attention.",
          );
          return;
        }

        table(
          ["Session", "State", "Title", "Reason", "Updated"],
          entries.map((e) => [
            e.sessionId.slice(0, 8),
            statusColor(e.state),
            e.title,
            e.reason ?? "-",
            formatRelativeTime(e.updatedAt),
          ]),
        );
      };

      try {
        if (opts.watch) {
          // Run once immediately, then poll
          await fetchAndDisplay();
          const interval = setInterval(() => {
            void fetchAndDisplay().catch((err: unknown) => {
              error(err instanceof Error ? err.message : String(err));
            });
          }, 2000);

          // Clean up on exit
          process.on("SIGINT", () => {
            clearInterval(interval);
            process.exit(0);
          });
        } else {
          await fetchAndDisplay();
        }
      } catch (err) {
        error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    });

  cmd
    .command("dismiss")
    .description("Dismiss attention for a session")
    .argument("<sessionId>", "Session ID")
    .action(async (sessionId: string) => {
      try {
        const { ok, data } = await api.post(`/api/attention/${sessionId}/dismiss`);
        if (ok) {
          success(`Dismissed attention for session ${sessionId.slice(0, 8)}`);
        } else {
          error(`Failed to dismiss: ${JSON.stringify(data)}`);
          process.exitCode = 1;
        }
      } catch (err) {
        error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    });

  return cmd;
}

function formatRelativeTime(iso: string): string {
  const now = Date.now();
  const then = new Date(iso).getTime();
  const diffMs = now - then;

  if (diffMs < 60_000) return "just now";
  if (diffMs < 3_600_000) return `${Math.floor(diffMs / 60_000)}m ago`;
  if (diffMs < 86_400_000) return `${Math.floor(diffMs / 3_600_000)}h ago`;
  return `${Math.floor(diffMs / 86_400_000)}d ago`;
}
