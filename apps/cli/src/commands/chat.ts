import { Command } from "commander";
import { createInterface, Interface as ReadlineInterface } from "node:readline";
import { api } from "../client.js";
import { success, error, info, warn, chalk } from "../format.js";
import { ensureDaemon, type DaemonStatus } from "../daemon-manager.js";

interface ChatAction {
  type: string;
  description: string;
  status: string;
  details?: Record<string, unknown>;
}

interface ChatResponse {
  message: string;
  actions?: ChatAction[];
  suggestions?: string[];
}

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

const SLASH_COMMANDS: Record<string, string> = {
  "/help": "Show available commands",
  "/status": "Show system status overview",
  "/projects": "List registered projects",
  "/agents": "List active agents",
  "/tasks": "List current tasks",
  "/focus": "Show items needing attention",
  "/run": "Execute a natural language intent (usage: /run <intent>)",
  "/kill": "Kill an agent session (usage: /kill <sessionId>)",
  "/clear": "Clear the terminal",
  "/quit": "Exit the chat",
};

export function chatCommand(): Command {
  const cmd = new Command("chat")
    .description("Interactive REPL — talk to Fennec like a tech lead")
    .action(async () => {
      // 1. Ensure daemon is running
      let daemonStatus: DaemonStatus;
      try {
        daemonStatus = await ensureDaemon();
      } catch (err) {
        error(err instanceof Error ? err.message : String(err));
        error("Cannot reach the Fennec daemon. Start it with: fennec daemon start");
        process.exitCode = 1;
        return;
      }

      // 2. Show welcome banner
      printBanner(daemonStatus);

      // 3. Start the REPL
      const rl = createInterface({
        input: process.stdin,
        output: process.stdout,
        terminal: true,
        history: [],
      });

      // Graceful Ctrl+C
      rl.on("SIGINT", () => {
        console.log();
        printGoodbye();
        rl.close();
        process.exit(0);
      });

      await replLoop(rl);
    });

  return cmd;
}

function printBanner(status: DaemonStatus): void {
  console.log();
  console.log(chalk.bold.cyan("  ╔══════════════════════════════════════╗"));
  console.log(chalk.bold.cyan("  ║") + chalk.bold("   Fennec Interactive Chat            ") + chalk.bold.cyan("║"));
  console.log(chalk.bold.cyan("  ║") + chalk.dim("   Talk to your orchestrator          ") + chalk.bold.cyan("║"));
  console.log(chalk.bold.cyan("  ╚══════════════════════════════════════╝"));
  console.log();
  console.log(
    chalk.dim("  Daemon: ") + chalk.green("running") +
    chalk.dim(` (PID ${status.pid}, port ${status.port})`) +
    chalk.dim("  Agents: ") + chalk.bold(String(status.activeAgents)),
  );
  console.log(chalk.dim("  Type /help for commands, or just talk naturally."));
  console.log();
}

function printGoodbye(): void {
  console.log(chalk.dim("  Goodbye!"));
  console.log();
}

function prompt(rl: ReadlineInterface): Promise<string | null> {
  return new Promise((resolve) => {
    rl.question(chalk.cyan("fennec> "), (answer) => {
      resolve(answer);
    });

    rl.once("close", () => {
      resolve(null);
    });
  });
}

async function replLoop(rl: ReadlineInterface): Promise<void> {
  while (true) {
    const input = await prompt(rl);

    // EOF or closed
    if (input === null) {
      printGoodbye();
      break;
    }

    const trimmed = input.trim();

    // Empty input — just show prompt again
    if (trimmed === "") continue;

    // Handle slash commands
    if (trimmed.startsWith("/")) {
      const shouldContinue = await handleSlashCommand(trimmed, rl);
      if (!shouldContinue) break;
      continue;
    }

    // Natural language — send to orchestrator
    await handleChatMessage(trimmed);
  }
}

async function handleSlashCommand(
  input: string,
  rl: ReadlineInterface,
): Promise<boolean> {
  const parts = input.split(/\s+/);
  const command = parts[0]!.toLowerCase();
  const args = parts.slice(1).join(" ");

  switch (command) {
    case "/help":
      printHelp();
      return true;

    case "/status":
      await showStatus();
      return true;

    case "/projects":
      await showProjects();
      return true;

    case "/agents":
      await showAgents();
      return true;

    case "/tasks":
      await showTasks();
      return true;

    case "/focus":
      await showAttention();
      return true;

    case "/run":
      if (!args) {
        warn("Usage: /run <natural language intent>");
      } else {
        await handleChatMessage(args);
      }
      return true;

    case "/kill":
      if (!args) {
        warn("Usage: /kill <sessionId>");
      } else {
        await killAgent(args);
      }
      return true;

    case "/clear":
      process.stdout.write("\x1b[2J\x1b[H");
      return true;

    case "/quit":
    case "/exit":
    case "/q":
      printGoodbye();
      rl.close();
      return false;

    default:
      warn(`Unknown command: ${command}`);
      info("Type /help for available commands.");
      return true;
  }
}

function printHelp(): void {
  console.log();
  console.log(chalk.bold.underline("Available Commands"));
  console.log();
  for (const [cmd, desc] of Object.entries(SLASH_COMMANDS)) {
    console.log(`  ${chalk.cyan(cmd.padEnd(12))} ${chalk.dim(desc)}`);
  }
  console.log();
  console.log(chalk.dim("  Or just type naturally to talk to Fennec."));
  console.log();
}

async function showStatus(): Promise<void> {
  try {
    const { data } = await api.get<HealthData>("/api/health");
    const health = data as HealthData;
    console.log();
    console.log(chalk.bold("  Daemon:  ") + chalk.green(health.status) + chalk.dim(` (PID ${health.pid})`));
    if (health.uptime !== null) {
      console.log(chalk.bold("  Uptime:  ") + formatUptime(health.uptime));
    }
    console.log(chalk.bold("  Agents:  ") + String(health.activeAgents));
    console.log();
  } catch {
    error("Could not fetch daemon status.");
  }
}

async function showProjects(): Promise<void> {
  try {
    const { data } = await api.get<Project[]>("/api/projects");
    const projects = data as Project[];
    console.log();
    if (projects.length === 0) {
      info("No projects registered.");
    } else {
      for (const p of projects) {
        const status = p.status ?? "active";
        const statusStr = status === "active" ? chalk.green(status) : chalk.yellow(status);
        console.log(
          `  ${chalk.bold(p.name)} ${chalk.dim(`(${p.id})`)} ${statusStr}`,
        );
        console.log(`    ${chalk.dim(p.path)}`);
      }
    }
    console.log();
  } catch {
    error("Could not fetch projects.");
  }
}

async function showAgents(): Promise<void> {
  try {
    const { data } = await api.get<AgentHandle[]>("/api/agents");
    const agents = data as AgentHandle[];
    console.log();
    if (agents.length === 0) {
      info("No active agents.");
    } else {
      for (const a of agents) {
        const activity = a.activity ?? "unknown";
        const activityStr = activity === "running" ? chalk.green(activity) : chalk.yellow(activity);
        console.log(
          `  ${chalk.cyan(a.sessionId.slice(0, 8))} ` +
          `PID ${chalk.bold(String(a.pid ?? "-"))} ` +
          `${activityStr}` +
          (a.taskId ? chalk.dim(` task:${a.taskId}`) : ""),
        );
      }
    }
    console.log();
  } catch {
    error("Could not fetch agents.");
  }
}

async function showTasks(): Promise<void> {
  try {
    const { data } = await api.get<Task[]>("/api/tasks");
    const tasks = data as Task[];
    console.log();
    if (tasks.length === 0) {
      info("No tasks found.");
    } else {
      for (const t of tasks) {
        const statusStr = colorizeStatus(t.status);
        const title = t.title ?? t.name ?? "(untitled)";
        console.log(
          `  ${chalk.dim(t.id.slice(0, 8))} ${statusStr} ${title}` +
          (t.priority ? chalk.dim(` [${t.priority}]`) : ""),
        );
      }
    }
    console.log();
  } catch {
    error("Could not fetch tasks.");
  }
}

async function showAttention(): Promise<void> {
  try {
    const { data } = await api.get<AttentionEntry[]>("/api/attention/needs-input");
    const entries = data as AttentionEntry[];
    console.log();
    if (entries.length === 0) {
      info("No sessions need attention.");
    } else {
      console.log(chalk.bold.yellow(`  ${entries.length} item(s) need your attention:`));
      console.log();
      for (const e of entries) {
        console.log(
          `  ${chalk.red("!")} ${chalk.bold(e.title)} ${chalk.dim(`(${e.sessionId.slice(0, 8)})`)}`,
        );
        if (e.reason) {
          console.log(`    ${chalk.dim(e.reason)}`);
        }
      }
    }
    console.log();
  } catch {
    error("Could not fetch attention queue.");
  }
}

async function killAgent(sessionId: string): Promise<void> {
  try {
    const { ok, data } = await api.del(`/api/agents/${sessionId}`);
    if (ok) {
      success(`Agent ${sessionId} killed`);
    } else {
      error(`Failed to kill agent: ${JSON.stringify(data)}`);
    }
  } catch (err) {
    error(err instanceof Error ? err.message : String(err));
  }
}

async function handleChatMessage(message: string): Promise<void> {
  console.log();

  try {
    const res = await api.post<ChatResponse>("/api/chat/orchestrate", {
      message,
    });

    if (!res.ok) {
      error(`Orchestrator error: ${JSON.stringify(res.data)}`);
      console.log();
      return;
    }

    const response = res.data as ChatResponse;

    // Display the message
    printChatResponse(response);
  } catch (err) {
    error(err instanceof Error ? err.message : String(err));
    console.log();
  }
}

function printChatResponse(response: ChatResponse): void {
  // Main message
  if (response.message) {
    const lines = response.message.split("\n");
    for (const line of lines) {
      console.log(`  ${line}`);
    }
    console.log();
  }

  // Actions taken
  if (response.actions && response.actions.length > 0) {
    console.log(chalk.bold("  Actions:"));
    for (const action of response.actions) {
      const statusIcon = actionStatusIcon(action.status);
      console.log(`    ${statusIcon} ${chalk.bold(action.type)} ${chalk.dim("-")} ${action.description}`);
      if (action.details) {
        for (const [key, value] of Object.entries(action.details)) {
          console.log(`      ${chalk.dim(`${key}:`)} ${String(value)}`);
        }
      }
    }
    console.log();
  }

  // Suggestions
  if (response.suggestions && response.suggestions.length > 0) {
    console.log(chalk.dim("  Suggestions:"));
    for (const suggestion of response.suggestions) {
      console.log(`    ${chalk.dim(">")} ${suggestion}`);
    }
    console.log();
  }
}

function actionStatusIcon(status: string): string {
  switch (status) {
    case "completed":
    case "done":
    case "success":
      return chalk.green("*");
    case "running":
    case "in_progress":
      return chalk.blue("~");
    case "pending":
    case "queued":
      return chalk.yellow("o");
    case "failed":
    case "error":
      return chalk.red("x");
    default:
      return chalk.dim("-");
  }
}

function colorizeStatus(status: string): string {
  switch (status) {
    case "running":
    case "active":
    case "done":
    case "completed":
      return chalk.green(status);
    case "idle":
    case "pending":
    case "queued":
      return chalk.yellow(status);
    case "stuck":
    case "failed":
    case "error":
      return chalk.red(status);
    default:
      return chalk.dim(status);
  }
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
