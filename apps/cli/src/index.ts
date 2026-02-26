#!/usr/bin/env node
import { Command } from "commander";
import { daemonCommand } from "./commands/daemon.js";
import { projectCommand } from "./commands/project.js";
import { taskCommand } from "./commands/task.js";
import { agentCommand } from "./commands/agent.js";

const program = new Command();

program
  .name("fennec")
  .description("Fennec — autonomous AI development orchestrator")
  .version("0.1.0");

program.addCommand(daemonCommand());
program.addCommand(projectCommand());
program.addCommand(taskCommand());
program.addCommand(agentCommand());

program.parseAsync(process.argv).catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
