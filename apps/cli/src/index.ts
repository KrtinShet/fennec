#!/usr/bin/env node
import { Command } from "commander";
import { daemonCommand } from "./commands/daemon.js";
import { projectCommand } from "./commands/project.js";
import { taskCommand } from "./commands/task.js";
import { agentCommand } from "./commands/agent.js";
import { attentionCommand } from "./commands/attention.js";
import { timelineCommand } from "./commands/timeline.js";
import { codeCommand } from "./commands/code.js";
import { statusCommand } from "./commands/status.js";
import { intentCommand } from "./commands/intent.js";
import { steerCommand } from "./commands/steer.js";
import { chatCommand } from "./commands/chat.js";
import { initCommand } from "./commands/init.js";
import { dashboardCommand } from "./commands/dashboard.js";

const program = new Command();

program
  .name("fennec")
  .description("Fennec — autonomous AI development orchestrator")
  .version("0.1.0");

program.addCommand(daemonCommand());
program.addCommand(projectCommand());
program.addCommand(taskCommand());
program.addCommand(agentCommand());
program.addCommand(attentionCommand());
program.addCommand(timelineCommand());
program.addCommand(codeCommand());
program.addCommand(statusCommand());
program.addCommand(intentCommand());
program.addCommand(steerCommand());
program.addCommand(chatCommand());
program.addCommand(initCommand());
program.addCommand(dashboardCommand());

program.parseAsync(process.argv).catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
