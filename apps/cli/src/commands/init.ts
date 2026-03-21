import { Command } from "commander";
import { createInterface } from "node:readline";
import { resolve, basename } from "node:path";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { api } from "../client.js";
import { success, error, info, warn, chalk } from "../format.js";
import { ensureDaemon } from "../daemon-manager.js";

interface ProjectInfo {
  name: string;
  description: string;
  language: string;
  framework: string;
  hasTypeScript: boolean;
  packageManager: string;
  scripts: string[];
  dependencies: string[];
}

interface RegisteredProject {
  id: string;
  name: string;
  path: string;
  status?: string;
}

interface ProjectDna {
  summary: string;
  architecture: string;
  conventions: string[];
  keyFiles: string[];
  techStack: string[];
}

interface InitOptions {
  name?: string;
  description?: string;
  noDna?: boolean;
  writeContext?: boolean;
  updateClaudeMd?: boolean;
  yes?: boolean;
}

export function initCommand(): Command {
  const cmd = new Command("init")
    .description("Initialize a project for Fennec orchestration")
    .argument("[path]", "Path to project directory (defaults to current directory)")
    .option("-n, --name <name>", "Project name (overrides auto-detection)")
    .option("-d, --description <desc>", "Project description")
    .option("--no-dna", "Skip Project DNA generation")
    .option("--write-context", "Write .autodev-context.json to project root")
    .option("--update-claude-md", "Append Fennec context to CLAUDE.md")
    .option("-y, --yes", "Skip confirmation prompts")
    .action(async (pathArg: string | undefined, opts: InitOptions) => {
      const projectPath = resolve(pathArg ?? ".");

      if (!existsSync(projectPath)) {
        error(`Path does not exist: ${projectPath}`);
        process.exitCode = 1;
        return;
      }

      // 1. Ensure daemon is running
      try {
        await ensureDaemon();
      } catch (err) {
        error(err instanceof Error ? err.message : String(err));
        error("Cannot reach the Fennec daemon. Start it with: fennec daemon start");
        process.exitCode = 1;
        return;
      }

      // 2. Scan for project information
      console.log();
      info(`Scanning project at ${chalk.bold(projectPath)}...`);
      console.log();

      const projectInfo = scanProject(projectPath);

      // Apply CLI overrides
      const projectName = opts.name ?? projectInfo.name;
      const projectDescription = opts.description ?? detectDescription(projectPath);

      // 3. Show detected info
      console.log(chalk.bold.underline("Detected Project Info"));
      console.log();
      console.log(chalk.bold("  Name:         ") + projectName);
      console.log(chalk.bold("  Path:         ") + projectPath);
      if (projectDescription) {
        console.log(chalk.bold("  Description:  ") + projectDescription);
      }
      console.log(chalk.bold("  Language:     ") + projectInfo.language);
      if (projectInfo.framework) {
        console.log(chalk.bold("  Framework:    ") + projectInfo.framework);
      }
      console.log(chalk.bold("  TypeScript:   ") + (projectInfo.hasTypeScript ? chalk.green("yes") : chalk.dim("no")));
      if (projectInfo.packageManager) {
        console.log(chalk.bold("  Pkg manager:  ") + projectInfo.packageManager);
      }
      if (projectInfo.dependencies.length > 0) {
        const depPreview = projectInfo.dependencies.slice(0, 8);
        const suffix = projectInfo.dependencies.length > 8
          ? chalk.dim(` (+${projectInfo.dependencies.length - 8} more)`)
          : "";
        console.log(chalk.bold("  Dependencies: ") + depPreview.join(", ") + suffix);
      }
      console.log();

      // 4. Confirm
      if (!opts.yes) {
        const confirmed = await confirm("Register this project with Fennec?");
        if (!confirmed) {
          warn("Aborted by user.");
          return;
        }
        console.log();
      }

      // 5. Register with daemon
      info("Registering project...");

      let project: RegisteredProject;
      try {
        const res = await api.post<RegisteredProject>("/api/projects", {
          name: projectName,
          path: projectPath,
          description: projectDescription,
          language: projectInfo.language,
          framework: projectInfo.framework,
        });
        if (!res.ok) {
          error(`Failed to register project: ${JSON.stringify(res.data)}`);
          process.exitCode = 1;
          return;
        }
        project = res.data as RegisteredProject;
        success(`Project registered: ${chalk.bold(projectName)} (${project.id})`);
      } catch (err) {
        error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
        return;
      }

      // 6. Generate Project DNA (unless skipped)
      let dna: ProjectDna | null = null;
      if (opts.noDna !== true) {
        console.log();
        info("Generating Project DNA...");

        try {
          const dnaRes = await api.post<ProjectDna>(
            `/api/projects/${project.id}/dna`,
            { path: projectPath },
          );
          if (dnaRes.ok) {
            dna = dnaRes.data as ProjectDna;
            success("Project DNA generated");
          } else {
            warn("DNA generation failed (non-critical, continuing)");
          }
        } catch {
          warn("DNA generation unavailable (non-critical, continuing)");
        }
      }

      // 7. Show DNA summary
      if (dna !== null) {
        console.log();
        console.log(chalk.bold.underline("Project DNA"));
        console.log();
        if (dna.summary) {
          console.log(`  ${dna.summary}`);
          console.log();
        }
        if (dna.architecture) {
          console.log(chalk.bold("  Architecture: ") + dna.architecture);
        }
        if (dna.techStack.length > 0) {
          console.log(chalk.bold("  Tech stack:   ") + dna.techStack.join(", "));
        }
        if (dna.conventions.length > 0) {
          console.log(chalk.bold("  Conventions:"));
          for (const convention of dna.conventions) {
            console.log(`    ${chalk.dim("-")} ${convention}`);
          }
        }
        if (dna.keyFiles.length > 0) {
          console.log(chalk.bold("  Key files:"));
          for (const file of dna.keyFiles) {
            console.log(`    ${chalk.dim("-")} ${file}`);
          }
        }
        console.log();
      }

      // 8. Optionally write .autodev-context.json
      if (opts.writeContext) {
        const contextPath = resolve(projectPath, ".autodev-context.json");
        const contextData = {
          projectId: project.id,
          name: projectName,
          description: projectDescription ?? "",
          language: projectInfo.language,
          framework: projectInfo.framework,
          ...(dna !== null ? { dna } : {}),
        };

        try {
          writeFileSync(contextPath, JSON.stringify(contextData, null, 2) + "\n", "utf-8");
          success(`Written: ${contextPath}`);
        } catch (err) {
          warn(`Could not write context file: ${err instanceof Error ? err.message : String(err)}`);
        }
      }

      // 9. Optionally update CLAUDE.md
      if (opts.updateClaudeMd) {
        const claudeMdPath = resolve(projectPath, "CLAUDE.md");
        const fennecBlock = buildClaudeMdBlock(project.id, projectName, dna);

        try {
          let existing = "";
          if (existsSync(claudeMdPath)) {
            existing = readFileSync(claudeMdPath, "utf-8");
          }

          if (existing.includes("<!-- fennec:start -->")) {
            // Replace existing block
            const updated = existing.replace(
              /<!-- fennec:start -->[\s\S]*?<!-- fennec:end -->/,
              fennecBlock,
            );
            writeFileSync(claudeMdPath, updated, "utf-8");
          } else {
            // Append block
            const separator = existing.length > 0 && !existing.endsWith("\n") ? "\n\n" : "\n";
            writeFileSync(claudeMdPath, existing + separator + fennecBlock + "\n", "utf-8");
          }
          success(`Updated: ${claudeMdPath}`);
        } catch (err) {
          warn(`Could not update CLAUDE.md: ${err instanceof Error ? err.message : String(err)}`);
        }
      }

      // 10. Show next steps
      console.log();
      console.log(chalk.bold.underline("Next Steps"));
      console.log();
      console.log(`  ${chalk.cyan("1.")} Create tasks:    ${chalk.dim(`fennec task create -p ${project.id} -t "Your task"`)}`);
      console.log(`  ${chalk.cyan("2.")} Use intents:     ${chalk.dim(`fennec intent "Build feature X" -p ${project.id}`)}`);
      console.log(`  ${chalk.cyan("3.")} Open chat:       ${chalk.dim("fennec chat")}`);
      console.log(`  ${chalk.cyan("4.")} Watch dashboard: ${chalk.dim("fennec dashboard")}`);
      console.log();
    });

  return cmd;
}

function scanProject(projectPath: string): ProjectInfo {
  const info: ProjectInfo = {
    name: basename(projectPath),
    description: "",
    language: "unknown",
    framework: "",
    hasTypeScript: false,
    packageManager: "",
    scripts: [],
    dependencies: [],
  };

  // Check for package.json
  const packageJsonPath = resolve(projectPath, "package.json");
  if (existsSync(packageJsonPath)) {
    try {
      const raw = readFileSync(packageJsonPath, "utf-8");
      const pkg = JSON.parse(raw) as Record<string, unknown>;

      if (typeof pkg["name"] === "string") info.name = pkg["name"];
      if (typeof pkg["description"] === "string") info.description = pkg["description"];

      info.language = "javascript";

      // Detect dependencies
      const deps = pkg["dependencies"];
      if (deps !== null && typeof deps === "object" && !Array.isArray(deps)) {
        info.dependencies = Object.keys(deps as Record<string, unknown>);
      }

      const devDeps = pkg["devDependencies"];
      if (devDeps !== null && typeof devDeps === "object" && !Array.isArray(devDeps)) {
        const devDepKeys = Object.keys(devDeps as Record<string, unknown>);
        info.dependencies = [...info.dependencies, ...devDepKeys];
      }

      // Detect scripts
      const scripts = pkg["scripts"];
      if (scripts !== null && typeof scripts === "object" && !Array.isArray(scripts)) {
        info.scripts = Object.keys(scripts as Record<string, unknown>);
      }

      // Detect framework
      const allDeps = info.dependencies;
      if (allDeps.includes("next")) info.framework = "Next.js";
      else if (allDeps.includes("@angular/core")) info.framework = "Angular";
      else if (allDeps.includes("vue")) info.framework = "Vue";
      else if (allDeps.includes("svelte")) info.framework = "Svelte";
      else if (allDeps.includes("express")) info.framework = "Express";
      else if (allDeps.includes("fastify")) info.framework = "Fastify";
      else if (allDeps.includes("hono")) info.framework = "Hono";
      else if (allDeps.includes("react")) info.framework = "React";
    } catch {
      // Malformed package.json — continue with defaults
    }
  }

  // Check for TypeScript
  const tsconfigPath = resolve(projectPath, "tsconfig.json");
  if (existsSync(tsconfigPath)) {
    info.hasTypeScript = true;
    info.language = "typescript";
  }

  // Detect package manager
  if (existsSync(resolve(projectPath, "pnpm-lock.yaml"))) {
    info.packageManager = "pnpm";
  } else if (existsSync(resolve(projectPath, "yarn.lock"))) {
    info.packageManager = "yarn";
  } else if (existsSync(resolve(projectPath, "bun.lockb")) || existsSync(resolve(projectPath, "bun.lock"))) {
    info.packageManager = "bun";
  } else if (existsSync(resolve(projectPath, "package-lock.json"))) {
    info.packageManager = "npm";
  }

  // Detect non-JS projects
  if (!existsSync(packageJsonPath)) {
    if (existsSync(resolve(projectPath, "Cargo.toml"))) {
      info.language = "rust";
    } else if (existsSync(resolve(projectPath, "go.mod"))) {
      info.language = "go";
    } else if (existsSync(resolve(projectPath, "pyproject.toml")) || existsSync(resolve(projectPath, "setup.py"))) {
      info.language = "python";
    } else if (existsSync(resolve(projectPath, "build.gradle")) || existsSync(resolve(projectPath, "pom.xml"))) {
      info.language = "java";
    }
  }

  return info;
}

function detectDescription(projectPath: string): string {
  // Try package.json description
  const packageJsonPath = resolve(projectPath, "package.json");
  if (existsSync(packageJsonPath)) {
    try {
      const raw = readFileSync(packageJsonPath, "utf-8");
      const pkg = JSON.parse(raw) as Record<string, unknown>;
      if (typeof pkg["description"] === "string" && pkg["description"].length > 0) {
        return pkg["description"];
      }
    } catch {
      // ignore
    }
  }

  return "";
}

function buildClaudeMdBlock(
  projectId: string,
  projectName: string,
  dna: ProjectDna | null,
): string {
  const lines: string[] = [];
  lines.push("<!-- fennec:start -->");
  lines.push(`## Fennec Orchestrator`);
  lines.push("");
  lines.push(`Project: ${projectName} (ID: ${projectId})`);

  if (dna !== null) {
    lines.push("");
    if (dna.summary) lines.push(dna.summary);
    if (dna.conventions.length > 0) {
      lines.push("");
      lines.push("Conventions:");
      for (const c of dna.conventions) {
        lines.push(`- ${c}`);
      }
    }
  }

  lines.push("<!-- fennec:end -->");
  return lines.join("\n");
}

function confirm(question: string): Promise<boolean> {
  return new Promise((resolve) => {
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    rl.question(
      `${chalk.yellow("?")} ${question} ${chalk.dim("[y/N]")} `,
      (answer) => {
        rl.close();
        resolve(
          answer.trim().toLowerCase() === "y" ||
            answer.trim().toLowerCase() === "yes",
        );
      },
    );
  });
}
