#!/usr/bin/env node
import { Command } from "commander";
import { authCommand } from "./commands/auth.js";
import { threadCommand } from "./commands/thread.js";
import { taskCommand } from "./commands/task.js";
import { workspaceCommand } from "./commands/workspace.js";
import { statusCommand } from "./commands/status.js";
import { sessionCommand } from "./commands/session.js";
import { harnessCommand } from "./commands/harness.js";
import { launchCommand } from "./commands/launch.js";

const program = new Command();

program.name("fennec").description("Fennec CLI").version("0.1.0");

program.addCommand(authCommand);
program.addCommand(threadCommand);
program.addCommand(taskCommand);
program.addCommand(workspaceCommand);
program.addCommand(statusCommand);
program.addCommand(sessionCommand);
program.addCommand(harnessCommand);
program.addCommand(launchCommand);

program.parse();
