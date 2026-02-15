import { Command } from "commander";
import { execSync } from "node:child_process";
import { ApiClient } from "../lib/client.js";
import { loadConfig } from "../lib/config.js";
import {
  printTable,
  printError,
  printSuccess,
  shortId,
  colorStatus,
  relativeTime,
  bold,
  dim,
} from "../lib/format.js";

export const threadCommand = new Command("thread").description(
  "Manage threads",
);

threadCommand
  .command("create")
  .description("Create a new thread")
  .argument("<message>", "Initial message for the thread")
  .option("--repo <repo>", "Repository reference (auto-detected from git)")
  .option("--project <id>", "Project ID (uses default if not set)")
  .action(
    async (message: string, opts: { repo?: string; project?: string }) => {
      try {
        const client = new ApiClient();
        const projectId = resolveProjectId(opts.project);

        const repo = opts.repo ?? detectGitRepo();

        const result = await client.post<{
          id: string;
          title?: string;
          status?: string;
        }>(`/projects/${projectId}/threads`, {
          message,
          repository: repo,
        });

        printSuccess(`Thread created: ${shortId(result.id)}`);
        if (result.title) console.log(`  Title: ${result.title}`);
      } catch (err) {
        printError((err as Error).message);
        process.exit(1);
      }
    },
  );

threadCommand
  .command("list")
  .description("List threads")
  .option("--status <status>", "Filter by status")
  .option("--limit <n>", "Max results", "20")
  .option("--project <id>", "Project ID")
  .action(
    async (opts: { status?: string; limit: string; project?: string }) => {
      try {
        const client = new ApiClient();
        const projectId = resolveProjectId(opts.project);

        let path = `/projects/${projectId}/threads`;
        const params = new URLSearchParams();
        if (opts.status) params.set("status", opts.status);
        if (opts.limit) params.set("limit", opts.limit);
        const qs = params.toString();
        if (qs) path += `?${qs}`;

        const result = await client.get<
          {
            id: string;
            title?: string;
            status?: string;
            updatedAt?: string;
          }[]
        >(path);

        const rows = (Array.isArray(result) ? result : []).slice(
          0,
          parseInt(opts.limit),
        );

        printTable(
          [
            {
              header: "ID",
              key: "id",
              width: 10,
              format: (v) => shortId(String(v)),
            },
            { header: "Title", key: "title", width: 40 },
            {
              header: "Status",
              key: "status",
              width: 12,
              format: (v) => colorStatus(String(v ?? "")),
            },
            {
              header: "Updated",
              key: "updatedAt",
              width: 10,
              format: (v) => (v ? relativeTime(String(v)) : ""),
            },
          ],
          rows as Record<string, unknown>[],
        );
      } catch (err) {
        printError((err as Error).message);
        process.exit(1);
      }
    },
  );

threadCommand
  .command("show")
  .description("Show thread details and messages")
  .argument("<id>", "Thread ID")
  .option("--full", "Show full message content without truncation")
  .action(async (id: string, opts: { full?: boolean }) => {
    try {
      const client = new ApiClient();

      const thread = await client.get<{
        id: string;
        title?: string;
        status?: string;
        createdAt?: string;
        updatedAt?: string;
        repository?: string;
        branch?: string;
      }>(`/threads/${id}`);

      console.log(bold(thread.title ?? "Untitled Thread"));
      console.log(dim(`ID: ${thread.id}`));
      if (thread.status) console.log(`Status: ${colorStatus(thread.status)}`);
      if (thread.repository) console.log(`Repo: ${thread.repository}`);
      if (thread.branch) console.log(`Branch: ${thread.branch}`);
      if (thread.createdAt)
        console.log(`Created: ${relativeTime(thread.createdAt)}`);
      if (thread.updatedAt)
        console.log(`Updated: ${relativeTime(thread.updatedAt)}`);
      console.log();

      const messages = await client.get<
        { role?: string; content?: string; createdAt?: string }[]
      >(`/threads/${id}/messages`);

      const msgs = Array.isArray(messages) ? messages : [];
      if (msgs.length === 0) {
        console.log(dim("  No messages yet."));
        return;
      }

      const MAX_LEN = 200;
      for (const msg of msgs) {
        const roleLabel =
          msg.role === "user"
            ? "\x1b[36mYou\x1b[0m"
            : msg.role === "assistant"
              ? "\x1b[33mAssistant\x1b[0m"
              : dim(msg.role ?? "system");
        const time = msg.createdAt
          ? dim(` ${relativeTime(msg.createdAt)}`)
          : "";
        console.log(`${roleLabel}${time}`);

        let content = msg.content ?? "";
        if (!opts.full && content.length > MAX_LEN) {
          content = content.slice(0, MAX_LEN) + dim("... (use --full)");
        }
        console.log(`  ${content}`);
        console.log();
      }
    } catch (err) {
      printError((err as Error).message);
      process.exit(1);
    }
  });

function resolveProjectId(explicit?: string): string {
  if (explicit) return explicit;
  const config = loadConfig();
  if (config.defaultProjectId) return config.defaultProjectId;
  console.error(
    "No project specified. Use --project <id> or set a default with `fennec workspace switch`.",
  );
  process.exit(1);
}

function detectGitRepo(): string | undefined {
  try {
    const remote = execSync("git remote get-url origin", {
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    }).trim();
    return remote || undefined;
  } catch {
    return undefined;
  }
}
