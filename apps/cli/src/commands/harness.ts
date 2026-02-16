import { Command } from "commander";
import { detectHarnesses } from "../harness/index.js";

export const harnessCommand = new Command("harness").description(
  "Manage agent harnesses (coding CLI tools)",
);

harnessCommand
  .command("list")
  .description("Detect and list available agent harnesses")
  .option("--json", "Output as JSON")
  .action((options: { json?: boolean }) => {
    const harnesses = detectHarnesses();

    if (options.json) {
      console.log(JSON.stringify(harnesses, null, 2));
      return;
    }

    console.log("\nAgent Harnesses:\n");

    const available = harnesses.filter((h) => h.detected);
    const unavailable = harnesses.filter((h) => !h.detected);

    if (available.length > 0) {
      console.log("  Available:");
      for (const h of available) {
        const version = h.version ? ` (v${h.version})` : "";
        const caps = [];
        if (h.capabilities.mcpSupport) caps.push("MCP");
        if (h.capabilities.systemPrompt) caps.push("SysPrompt");
        if (h.capabilities.sessionResume) caps.push("Resume");
        if (h.capabilities.permissionModes) caps.push("Perms");
        const capsStr = caps.length > 0 ? ` [${caps.join(", ")}]` : "";
        console.log(`    \u2713 ${h.name}${version}${capsStr}`);
      }
    }

    if (unavailable.length > 0) {
      console.log("\n  Not found:");
      for (const h of unavailable) {
        console.log(`    \u2717 ${h.name} (${h.command})`);
      }
    }

    console.log(
      `\n  ${available.length}/${harnesses.length} harnesses available\n`,
    );
  });
