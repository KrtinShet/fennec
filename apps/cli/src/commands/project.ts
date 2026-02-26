import { Command } from "commander";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
import { api } from "../client.js";
import { success, error, table, statusColor } from "../format.js";

interface Project {
  id: string;
  name: string;
  path: string;
  status?: string;
}

export function projectCommand(): Command {
  const cmd = new Command("project").description("Manage projects");

  cmd
    .command("register")
    .description("Register a project directory with the daemon")
    .argument("<path>", "Path to project directory")
    .option("-n, --name <name>", "Project name (defaults to directory name)")
    .action(async (pathArg: string, opts: { name?: string }) => {
      const projectPath = resolve(pathArg);
      if (!existsSync(projectPath)) {
        error(`Path does not exist: ${projectPath}`);
        process.exitCode = 1;
        return;
      }

      const name = opts.name ?? projectPath.split("/").pop() ?? "unnamed";

      try {
        const { ok, data } = await api.post<Project>("/api/projects", {
          name,
          path: projectPath,
        });
        if (ok) {
          success(`Registered project "${name}" (${(data as Project).id})`);
        } else {
          error(`Failed to register project: ${JSON.stringify(data)}`);
          process.exitCode = 1;
        }
      } catch (err) {
        error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    });

  cmd
    .command("list")
    .description("List registered projects")
    .action(async () => {
      try {
        const { data } = await api.get<Project[]>("/api/projects");
        const projects = data as Project[];
        table(
          ["ID", "Name", "Path", "Status"],
          projects.map((p) => [
            p.id,
            p.name,
            p.path,
            statusColor(p.status ?? "active"),
          ]),
        );
      } catch (err) {
        error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    });

  cmd
    .command("show")
    .description("Show project details")
    .argument("<id>", "Project ID")
    .action(async (id: string) => {
      try {
        const { ok, data } = await api.get<Project>(`/api/projects/${id}`);
        if (!ok) {
          error(`Project not found: ${id}`);
          process.exitCode = 1;
          return;
        }
        const p = data as Project;
        console.log(`ID:     ${p.id}`);
        console.log(`Name:   ${p.name}`);
        console.log(`Path:   ${p.path}`);
        if (p.status) console.log(`Status: ${statusColor(p.status)}`);
      } catch (err) {
        error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    });

  return cmd;
}
