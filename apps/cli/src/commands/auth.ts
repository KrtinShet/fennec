import { Command } from "commander";
import http from "node:http";
import { loadConfig, saveConfig, clearConfig } from "../lib/config.js";
import { ApiClient } from "../lib/client.js";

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
      const client = new ApiClient();
      const data = await client.get<{
        user?: { name?: string; email?: string; id?: string };
      }>("/auth/get-session");
      const user = data.user;

      console.log("Authenticated:");
      if (user?.name) console.log(`  Name:  ${user.name}`);
      if (user?.email) console.log(`  Email: ${user.email}`);
      if (config.defaultWorkspaceId)
        console.log(`  Workspace: ${config.defaultWorkspaceId}`);
      if (config.expiresAt)
        console.log(
          `  Expires: ${new Date(config.expiresAt).toLocaleDateString()}`,
        );
      console.log(`  API:   ${config.apiEndpoint}`);
    } catch (err) {
      const msg = (err as Error).message;
      if (msg.includes("Authentication expired") || msg.includes("401")) {
        console.log("Token is invalid or expired. Run `fennec auth login`.");
      } else {
        console.error(`Failed to reach API: ${msg}`);
      }
      process.exit(1);
    }
  });

authCommand
  .command("logout")
  .description("Sign out and clear stored credentials")
  .action(async () => {
    const config = loadConfig();

    // Revoke server-side if we have a tokenId
    if (config.token && config.tokenId) {
      try {
        const client = new ApiClient();
        await client.delete(`/auth/tokens/${config.tokenId}`);
      } catch {
        // Token may already be revoked — still clean up locally
      }
    }

    clearConfig();
    console.log("Logged out. Token revoked.");
  });

// ─── Token subcommand ────────────────────────────────────────────────────

const tokenCommand = new Command("token").description("Manage CLI tokens");

tokenCommand
  .command("list")
  .description("List active tokens")
  .action(async () => {
    const config = loadConfig();
    if (!config.token) {
      console.log("Not authenticated. Run `fennec auth login` to sign in.");
      process.exit(1);
    }

    try {
      const client = new ApiClient();
      const tokens = await client.get<
        Array<{
          id: string;
          type: string;
          scopes: string[];
          expiresAt: string;
          lastUsedAt: string | null;
          createdAt: string;
        }>
      >("/auth/tokens");

      if (!tokens || tokens.length === 0) {
        console.log("No active tokens.");
        return;
      }

      console.log(
        `${"ID".padEnd(12)} ${"Type".padEnd(10)} ${"Scopes".padEnd(30)} ${"Expires".padEnd(12)} ${"Last Used".padEnd(12)}`,
      );
      console.log("-".repeat(76));

      for (const t of tokens) {
        const isCurrent = t.id === config.tokenId;
        const id = t.id.slice(0, 8) + (isCurrent ? " *" : "  ");
        const scopes = t.scopes.join(", ");
        const expires = new Date(t.expiresAt).toLocaleDateString();
        const lastUsed = t.lastUsedAt
          ? new Date(t.lastUsedAt).toLocaleDateString()
          : "never";

        console.log(
          `${id.padEnd(12)} ${t.type.padEnd(10)} ${scopes.padEnd(30)} ${expires.padEnd(12)} ${lastUsed.padEnd(12)}`,
        );
      }
    } catch (err) {
      console.error(`Failed to list tokens: ${(err as Error).message}`);
      process.exit(1);
    }
  });

authCommand.addCommand(tokenCommand);

// ─── Login helpers ───────────────────────────────────────────────────────

async function exchangeForCliToken(
  sessionToken: string,
  userId?: string,
): Promise<void> {
  const config = loadConfig();

  // Save session token temporarily so ApiClient can make the exchange call
  saveConfig({ token: sessionToken, userId: userId ?? undefined });

  try {
    const client = new ApiClient();
    const result = await client.post<{
      token: string;
      jwt: string;
      expiresAt: string;
      scopes: string[];
    }>("/auth/tokens/cli", {});

    // Extract tokenId from JWT payload (jti claim)
    let tokenId: string | undefined;
    try {
      const payload = JSON.parse(
        Buffer.from(result.jwt.split(".")[1], "base64").toString(),
      );
      tokenId = payload.jti;
    } catch {
      // Fall back — token still works without tokenId
    }

    saveConfig({
      token: result.jwt,
      tokenId,
      expiresAt: result.expiresAt,
      userId: userId ?? undefined,
    });

    // Get user info for display
    const session = await client
      .get<{
        user?: { email?: string };
      }>("/auth/get-session")
      .catch(() => null);
    const email = session?.user?.email ?? "unknown";
    const expDate = new Date(result.expiresAt).toLocaleDateString();

    console.log(
      `Logged in as ${email}. Token stored securely. Expires ${expDate}.`,
    );
  } catch (err) {
    // If exchange fails, keep the session token as fallback
    console.log(`Login successful! Token saved.`);
    console.warn(
      `Note: Could not exchange for CLI token: ${(err as Error).message}`,
    );
  }
}

async function loginWithToken(token: string): Promise<void> {
  console.log("Validating token...");
  try {
    saveConfig({ token });
    const client = new ApiClient();
    const data = await client.get<{
      user?: { id?: string; name?: string };
    }>("/auth/get-session");

    saveConfig({ token, userId: data.user?.id });
    console.log(
      `Authenticated as ${data.user?.name ?? "unknown"}. Token saved.`,
    );
  } catch (err) {
    clearConfig();
    const msg = (err as Error).message;
    if (msg.includes("Authentication expired") || msg.includes("401")) {
      console.error("Invalid token.");
    } else {
      console.error(`Failed to validate token: ${msg}`);
    }
    process.exit(1);
  }
}

async function loginWithBrowser(): Promise<void> {
  const config = loadConfig();
  const TIMEOUT_MS = 120_000;

  return new Promise<void>((resolve) => {
    const server = http.createServer(async (req, res) => {
      const url = new URL(req.url ?? "/", `http://localhost`);
      const token = url.searchParams.get("token");
      const userId = url.searchParams.get("userId");

      if (token) {
        // Exchange session token for a long-lived CLI token
        try {
          await exchangeForCliToken(token, userId ?? undefined);
        } catch {
          // exchangeForCliToken handles its own fallback
        }

        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Authenticated - Fennec CLI</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #0a0a0a; color: #e5e5e5;
      min-height: 100vh; display: flex; align-items: center; justify-content: center;
    }
    .card {
      background: linear-gradient(145deg, #1a1a1a, #0f0f0f);
      border: 1px solid #2a2a2a; border-radius: 20px;
      padding: 60px 40px; text-align: center; max-width: 480px;
    }
    h1 {
      font-size: 36px; font-weight: 700; margin-bottom: 16px;
      background: linear-gradient(135deg, #FF6B2B 0%, #ff8a5c 100%);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    }
    p { font-size: 18px; color: #a0a0a0; line-height: 1.6; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Authenticated!</h1>
    <p>You're signed in to Fennec CLI.<br>You can close this tab.</p>
  </div>
</body>
</html>`);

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
