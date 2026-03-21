import { Command } from "commander";
import { api } from "../client.js";
import { chalk } from "../format.js";
import { ensureDaemon } from "../daemon-manager.js";

// ---------------------------------------------------------------------------
// Data interfaces
// ---------------------------------------------------------------------------

interface HealthData {
  status: string;
  pid: number;
  uptime: number | null;
  activeAgents: number;
}

interface Project {
  id: string;
  name: string;
  path: string;
  status?: string;
}

interface AgentHandle {
  sessionId: string;
  pid?: number;
  taskId?: string;
  activity?: string;
}

interface Task {
  id: string;
  title?: string;
  name?: string;
  status: string;
  priority?: string;
  projectId?: string;
}

interface AttentionEntry {
  sessionId: string;
  taskId: string;
  state: string;
  title: string;
  reason?: string;
}

// ---------------------------------------------------------------------------
// Dashboard state
// ---------------------------------------------------------------------------

interface DashboardData {
  health: HealthData | null;
  projects: Project[];
  agents: AgentHandle[];
  tasks: Task[];
  attention: AttentionEntry[];
  fetchedAt: Date;
}

// ---------------------------------------------------------------------------
// Command
// ---------------------------------------------------------------------------

export function dashboardCommand(): Command {
  const cmd = new Command("dashboard")
    .description("Live terminal dashboard with auto-refresh")
    .option("--refresh <seconds>", "Refresh interval in seconds", "5")
    .option("--once", "Render once and exit (no auto-refresh)")
    .action(async (opts: { refresh: string; once?: boolean }) => {
      // Ensure daemon is running
      try {
        await ensureDaemon();
      } catch (err) {
        console.error(
          chalk.red("x"),
          err instanceof Error ? err.message : String(err),
        );
        console.error(
          chalk.red("x"),
          "Cannot reach the Fennec daemon. Start it with: fennec daemon start",
        );
        process.exitCode = 1;
        return;
      }

      const refreshMs = Math.max(1, parseInt(opts.refresh, 10) || 5) * 1000;

      if (opts.once) {
        const data = await fetchDashboardData();
        render(data);
        return;
      }

      // Set up Ctrl+C handler
      let running = true;
      process.on("SIGINT", () => {
        running = false;
        // Show cursor, clear alternate screen
        process.stdout.write("\x1b[?25h");
        process.stdout.write("\x1b[?1049l");
        console.log();
        console.log(chalk.dim("Dashboard closed."));
        process.exit(0);
      });

      // Switch to alternate screen buffer, hide cursor
      process.stdout.write("\x1b[?1049h");
      process.stdout.write("\x1b[?25l");

      while (running) {
        const data = await fetchDashboardData();
        clearScreen();
        render(data);

        // Wait for next refresh
        await new Promise<void>((r) => setTimeout(r, refreshMs));
      }
    });

  return cmd;
}

// ---------------------------------------------------------------------------
// Data fetching
// ---------------------------------------------------------------------------

async function fetchDashboardData(): Promise<DashboardData> {
  const data: DashboardData = {
    health: null,
    projects: [],
    agents: [],
    tasks: [],
    attention: [],
    fetchedAt: new Date(),
  };

  // Fetch all data in parallel for speed
  const [healthResult, projectsResult, agentsResult, tasksResult, attentionResult] =
    await Promise.allSettled([
      api.get<HealthData>("/api/health"),
      api.get<Project[]>("/api/projects"),
      api.get<AgentHandle[]>("/api/agents"),
      api.get<Task[]>("/api/tasks"),
      api.get<AttentionEntry[]>("/api/attention/needs-input"),
    ]);

  if (healthResult.status === "fulfilled" && healthResult.value.ok) {
    data.health = healthResult.value.data as HealthData;
  }
  if (projectsResult.status === "fulfilled" && projectsResult.value.ok) {
    data.projects = projectsResult.value.data as Project[];
  }
  if (agentsResult.status === "fulfilled" && agentsResult.value.ok) {
    data.agents = agentsResult.value.data as AgentHandle[];
  }
  if (tasksResult.status === "fulfilled" && tasksResult.value.ok) {
    data.tasks = tasksResult.value.data as Task[];
  }
  if (attentionResult.status === "fulfilled" && attentionResult.value.ok) {
    data.attention = attentionResult.value.data as AttentionEntry[];
  }

  return data;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function clearScreen(): void {
  process.stdout.write("\x1b[2J\x1b[H");
}

function render(data: DashboardData): void {
  const width = Math.min(process.stdout.columns || 80, 120);
  const line = "\u2500".repeat(width);

  // Header
  console.log();
  console.log(
    chalk.bold.cyan("  FENNEC DASHBOARD") +
    chalk.dim(`  ${data.fetchedAt.toLocaleTimeString()}`) +
    chalk.dim("  (Ctrl+C to exit)"),
  );
  console.log(chalk.dim(`  ${line}`));
  console.log();

  // Daemon status
  renderDaemonStatus(data.health);

  // Projects
  renderProjects(data.projects, width);

  // Active agents
  renderAgents(data.agents, width);

  // Attention queue
  renderAttention(data.attention, width);

  // Task progress
  renderTasks(data.tasks, width);
}

function renderDaemonStatus(health: HealthData | null): void {
  if (health === null) {
    console.log(chalk.bold("  Daemon:  ") + chalk.red("offline"));
    console.log();
    return;
  }

  const uptimeStr = health.uptime !== null ? formatUptime(health.uptime) : "n/a";
  console.log(
    chalk.bold("  Daemon:  ") + chalk.green(health.status) +
    chalk.dim(` (PID ${health.pid})`) +
    chalk.bold("   Uptime: ") + uptimeStr +
    chalk.bold("   Agents: ") + colorizeCount(health.activeAgents),
  );
  console.log();
}

function renderProjects(projects: Project[], width: number): void {
  console.log(chalk.bold.underline("  Projects") + chalk.dim(` (${projects.length})`));
  console.log();

  if (projects.length === 0) {
    console.log(chalk.dim("    No projects registered."));
    console.log();
    return;
  }

  for (const p of projects) {
    const status = p.status ?? "active";
    const statusStr = colorizeStatus(status);
    const name = truncate(p.name, 25);
    const path = truncate(p.path, width - 50);
    console.log(
      `    ${statusStr} ${chalk.bold(name.padEnd(26))} ${chalk.dim(path)}`,
    );
  }
  console.log();
}

function renderAgents(agents: AgentHandle[], width: number): void {
  console.log(chalk.bold.underline("  Active Agents") + chalk.dim(` (${agents.length})`));
  console.log();

  if (agents.length === 0) {
    console.log(chalk.dim("    No active agents."));
    console.log();
    return;
  }

  // Header
  console.log(
    chalk.dim("    ") +
    chalk.bold("Session".padEnd(12)) +
    chalk.bold("PID".padEnd(10)) +
    chalk.bold("Activity".padEnd(14)) +
    chalk.bold("Task"),
  );
  console.log(chalk.dim("    " + "\u2500".repeat(Math.min(width - 8, 60))));

  for (const a of agents) {
    const activity = a.activity ?? "unknown";
    console.log(
      "    " +
      chalk.cyan(a.sessionId.slice(0, 8).padEnd(12)) +
      (a.pid != null ? String(a.pid).padEnd(10) : "-".padEnd(10)) +
      colorizeStatus(activity).padEnd(14 + colorPadding(activity)) +
      chalk.dim(a.taskId ?? "-"),
    );
  }
  console.log();
}

function renderAttention(entries: AttentionEntry[], _width: number): void {
  console.log(
    chalk.bold.underline("  Pending Approvals") +
    (entries.length > 0
      ? chalk.bold.red(` (${entries.length})`)
      : chalk.dim(" (0)")),
  );
  console.log();

  if (entries.length === 0) {
    console.log(chalk.dim("    None. All clear."));
    console.log();
    return;
  }

  for (const e of entries) {
    console.log(
      `    ${chalk.red("!")} ${chalk.bold(truncate(e.title, 50))} ` +
      chalk.dim(`(${e.sessionId.slice(0, 8)})`),
    );
    if (e.reason) {
      console.log(`      ${chalk.dim(e.reason)}`);
    }
  }
  console.log();
}

function renderTasks(tasks: Task[], width: number): void {
  // Compute status breakdown
  const statusCounts = new Map<string, number>();
  for (const t of tasks) {
    const count = statusCounts.get(t.status) ?? 0;
    statusCounts.set(t.status, count + 1);
  }

  console.log(chalk.bold.underline("  Task Progress") + chalk.dim(` (${tasks.length} total)`));
  console.log();

  if (tasks.length === 0) {
    console.log(chalk.dim("    No tasks."));
    console.log();
    return;
  }

  // Progress bar
  const barWidth = Math.min(width - 12, 60);
  const completed = (statusCounts.get("done") ?? 0) + (statusCounts.get("completed") ?? 0);
  const running = statusCounts.get("running") ?? 0;
  const failed = (statusCounts.get("failed") ?? 0) + (statusCounts.get("error") ?? 0);
  const pending = tasks.length - completed - running - failed;

  const completedChars = Math.round((completed / tasks.length) * barWidth);
  const runningChars = Math.round((running / tasks.length) * barWidth);
  const failedChars = Math.round((failed / tasks.length) * barWidth);
  const pendingChars = barWidth - completedChars - runningChars - failedChars;

  const bar =
    chalk.green("\u2588".repeat(Math.max(0, completedChars))) +
    chalk.blue("\u2588".repeat(Math.max(0, runningChars))) +
    chalk.red("\u2588".repeat(Math.max(0, failedChars))) +
    chalk.gray("\u2591".repeat(Math.max(0, pendingChars)));

  console.log(`    ${bar}`);
  console.log(
    "    " +
    chalk.green(`${completed} done`) + "  " +
    chalk.blue(`${running} running`) + "  " +
    chalk.red(`${failed} failed`) + "  " +
    chalk.gray(`${pending} pending`),
  );
  console.log();

  // Show recent tasks (up to 10)
  const recent = tasks.slice(0, 10);
  for (const t of recent) {
    const title = t.title ?? t.name ?? "(untitled)";
    const priority = t.priority ? chalk.dim(` [${t.priority}]`) : "";
    console.log(
      `    ${colorizeStatus(t.status)} ${truncate(title, 50)}${priority}`,
    );
  }

  if (tasks.length > 10) {
    console.log(chalk.dim(`    ... and ${tasks.length - 10} more`));
  }
  console.log();
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function colorizeStatus(status: string): string {
  switch (status) {
    case "running":
    case "active":
      return chalk.green(status);
    case "done":
    case "completed":
    case "ok":
      return chalk.green(status);
    case "idle":
    case "pending":
    case "queued":
      return chalk.yellow(status);
    case "stuck":
    case "failed":
    case "error":
      return chalk.red(status);
    case "exited":
    case "stopped":
      return chalk.gray(status);
    default:
      return chalk.dim(status);
  }
}

function colorizeCount(n: number): string {
  if (n === 0) return chalk.dim("0");
  return chalk.bold.green(String(n));
}

/**
 * Calculate extra padding needed due to ANSI escape codes in colorized text.
 * chalk wraps text in escape sequences that add non-visible characters.
 */
function colorPadding(text: string): number {
  const colorized = colorizeStatus(text);
  return colorized.length - text.length;
}

function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 3) + "..." : s;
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
