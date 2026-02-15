import { Command } from "commander";
import http from "node:http";
import { loadConfig, saveConfig, clearConfig } from "../lib/config.js";

export const authCommand = new Command("auth").description(
  "Authenticate with Fennec",
);

authCommand
  .command("login")
  .description("Sign in to Fennec")
  .option("--token <key>", "Authenticate with an API key directly")
  .action(async (opts: { token?: string }) => {
    if (opts.token) {
      await loginWithToken(opts.token);
    } else {
      await loginWithBrowser();
    }
  });

authCommand
  .command("status")
  .description("Show current authentication status")
  .action(async () => {
    const config = loadConfig();

    if (!config.token) {
      console.log("Not authenticated. Run `fennec auth login` to sign in.");
      process.exit(1);
    }

    try {
      const res = await fetch(`${config.apiEndpoint}/auth/get-session`, {
        headers: { Authorization: `Bearer ${config.token}` },
      });

      if (!res.ok) {
        console.log("Token is invalid or expired. Run `fennec auth login`.");
        process.exit(1);
      }

      const data = (await res.json()) as {
        user?: { name?: string; email?: string; id?: string };
      };
      const user = data.user;

      console.log("Authenticated:");
      if (user?.name) console.log(`  Name:  ${user.name}`);
      if (user?.email) console.log(`  Email: ${user.email}`);
      if (config.defaultWorkspaceId)
        console.log(`  Workspace: ${config.defaultWorkspaceId}`);
      console.log(`  API:   ${config.apiEndpoint}`);
    } catch {
      console.error("Failed to reach API. Is the server running?");
      process.exit(1);
    }
  });

authCommand
  .command("logout")
  .description("Sign out and clear stored credentials")
  .action(() => {
    clearConfig();
    console.log("Logged out.");
  });

async function loginWithToken(token: string): Promise<void> {
  const config = loadConfig();

  console.log("Validating token...");
  try {
    const res = await fetch(`${config.apiEndpoint}/auth/get-session`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
      console.error("Invalid token.");
      process.exit(1);
    }

    const data = (await res.json()) as {
      user?: { id?: string; name?: string };
    };

    saveConfig({ token, userId: data.user?.id });
    console.log(
      `Authenticated as ${data.user?.name ?? "unknown"}. Token saved.`,
    );
  } catch {
    console.error("Failed to validate token. Is the server running?");
    process.exit(1);
  }
}

async function loginWithBrowser(): Promise<void> {
  const config = loadConfig();
  const TIMEOUT_MS = 120_000;

  return new Promise<void>((resolve) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url ?? "/", `http://localhost`);
      const token = url.searchParams.get("token");
      const userId = url.searchParams.get("userId");

      if (token) {
        saveConfig({ token, userId: userId ?? undefined });

        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(
          "<html><body><h2>Authenticated! You can close this tab.</h2></body></html>",
        );

        console.log("Login successful! Token saved.");
        cleanup();
        resolve();
      } else {
        res.writeHead(400, { "Content-Type": "text/plain" });
        res.end("Missing token parameter");
      }
    });

    const timeout = setTimeout(() => {
      console.error("Login timed out after 120 seconds.");
      cleanup();
      process.exit(1);
    }, TIMEOUT_MS);

    function cleanup() {
      clearTimeout(timeout);
      server.close();
    }

    server.listen(0, () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        console.error("Failed to start callback server.");
        process.exit(1);
      }

      const callbackUrl = `http://localhost:${addr.port}/callback`;
      const loginUrl = `${config.apiEndpoint}/auth/cli?callback=${encodeURIComponent(callbackUrl)}`;

      console.log("Opening browser for authentication...");
      console.log(`If the browser doesn't open, visit:\n  ${loginUrl}\n`);

      import("node:child_process").then(({ exec }) => {
        const cmd =
          process.platform === "darwin"
            ? "open"
            : process.platform === "win32"
              ? "start"
              : "xdg-open";
        exec(`${cmd} "${loginUrl}"`);
      });
    });
  });
}
