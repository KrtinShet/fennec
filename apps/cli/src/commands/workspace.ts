import { Command } from "commander";
import { ApiClient } from "../lib/client.js";
import { loadConfig, saveConfig } from "../lib/config.js";
import {
  printTable,
  printError,
  printSuccess,
  shortId,
  bold,
  dim,
} from "../lib/format.js";

export const workspaceCommand = new Command("workspace").description(
  "Manage workspaces",
);

workspaceCommand
  .command("list")
  .description("List workspaces")
  .action(async () => {
    try {
      const client = new ApiClient();
      const config = loadConfig();

      const result =
        await client.get<{ id: string; name?: string; slug?: string }[]>(
          "/workspaces",
        );

      const rows = (Array.isArray(result) ? result : []).map((w) => ({
        ...w,
        active: w.id === config.defaultWorkspaceId ? "●" : "",
      }));

      printTable(
        [
          { header: "", key: "active", width: 2 },
          {
            header: "ID",
            key: "id",
            width: 10,
            format: (v) => shortId(String(v)),
          },
          { header: "Name", key: "name", width: 30 },
          { header: "Slug", key: "slug", width: 20 },
        ],
        rows as Record<string, unknown>[],
      );
    } catch (err) {
      printError((err as Error).message);
      process.exit(1);
    }
  });

workspaceCommand
  .command("switch")
  .description("Set the active workspace and project")
  .argument("<workspaceId>", "Workspace ID to switch to")
  .option("--project <id>", "Also set default project ID")
  .action(async (workspaceId: string, opts: { project?: string }) => {
    try {
      const client = new ApiClient();
      // Validate workspace exists
      await client.get(`/workspaces/${workspaceId}`);

      const updates: Record<string, string> = {
        defaultWorkspaceId: workspaceId,
      };
      if (opts.project) {
        updates.defaultProjectId = opts.project;
      }

      saveConfig(updates);
      printSuccess(`Switched to workspace ${shortId(workspaceId)}`);
      if (opts.project) {
        printSuccess(`Default project set to ${shortId(opts.project)}`);
      }
    } catch (err) {
      printError((err as Error).message);
      process.exit(1);
    }
  });
