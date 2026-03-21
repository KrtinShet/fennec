import { Command } from "commander";
import { api } from "../client.js";
import { success, error } from "../format.js";

export function steerCommand(): Command {
  const cmd = new Command("steer")
    .description("Send a message to redirect a running agent")
    .argument("<agentId>", "Agent session ID")
    .argument("<message>", "Message to send to the agent")
    .action(async (agentId: string, message: string) => {
      try {
        const { ok, data } = await api.post(
          `/api/agents/${agentId}/send`,
          { message },
        );

        if (ok) {
          success(`Message sent to agent ${agentId.slice(0, 8)}`);
        } else {
          error(
            `Failed to send message: ${JSON.stringify(data)}`,
          );
          process.exitCode = 1;
        }
      } catch (err) {
        if (
          err instanceof Error &&
          err.message.includes("Cannot connect")
        ) {
          error(
            "Cannot reach the Fennec daemon. Start it with: fennec daemon start",
          );
        } else {
          error(err instanceof Error ? err.message : String(err));
        }
        process.exitCode = 1;
      }
    });

  return cmd;
}
