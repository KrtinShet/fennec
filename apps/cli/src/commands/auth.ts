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
  .action(() => {
    clearConfig();
    console.log("Logged out.");
  });

async function loginWithToken(token: string): Promise<void> {
  console.log("Validating token...");
  try {
    // Save token first so ApiClient can use it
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
    // Clear invalid token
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
    const server = http.createServer((req, res) => {
      const url = new URL(req.url ?? "/", `http://localhost`);
      const token = url.searchParams.get("token");
      const userId = url.searchParams.get("userId");

      if (token) {
        saveConfig({ token, userId: userId ?? undefined });

        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Authenticated - Fennec CLI</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background: #0a0a0a;
      color: #e5e5e5;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      animation: fadeIn 0.5s ease-out;
    }

    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    .container {
      text-align: center;
      max-width: 480px;
      width: 100%;
    }

    .card {
      background: linear-gradient(145deg, #1a1a1a, #0f0f0f);
      border: 1px solid #2a2a2a;
      border-radius: 20px;
      padding: 60px 40px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
      animation: slideUp 0.6s ease-out;
    }

    @keyframes slideUp {
      from {
        opacity: 0;
        transform: translateY(20px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .logo {
      margin-bottom: 30px;
      animation: scaleIn 0.7s ease-out;
    }

    @keyframes scaleIn {
      from {
        opacity: 0;
        transform: scale(0.8);
      }
      to {
        opacity: 1;
        transform: scale(1);
      }
    }

    .fennec-icon {
      width: 80px;
      height: 80px;
      margin: 0 auto 20px;
      filter: drop-shadow(0 0 20px rgba(255, 107, 43, 0.3));
    }

    .success-icon {
      width: 120px;
      height: 120px;
      margin: 0 auto 30px;
      position: relative;
      animation: successPop 0.8s cubic-bezier(0.68, -0.55, 0.265, 1.55);
    }

    @keyframes successPop {
      0% {
        opacity: 0;
        transform: scale(0);
      }
      50% {
        transform: scale(1.1);
      }
      100% {
        opacity: 1;
        transform: scale(1);
      }
    }

    .checkmark-circle {
      stroke: #FF6B2B;
      stroke-width: 3;
      fill: none;
      stroke-dasharray: 339;
      stroke-dashoffset: 339;
      animation: drawCircle 0.8s ease-out 0.3s forwards;
      filter: drop-shadow(0 0 15px rgba(255, 107, 43, 0.5));
    }

    @keyframes drawCircle {
      to {
        stroke-dashoffset: 0;
      }
    }

    .checkmark-check {
      stroke: #FF6B2B;
      stroke-width: 4;
      fill: none;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-dasharray: 70;
      stroke-dashoffset: 70;
      animation: drawCheck 0.5s ease-out 0.8s forwards;
      filter: drop-shadow(0 0 10px rgba(255, 107, 43, 0.4));
    }

    @keyframes drawCheck {
      to {
        stroke-dashoffset: 0;
      }
    }

    h1 {
      font-size: 36px;
      font-weight: 700;
      margin-bottom: 16px;
      background: linear-gradient(135deg, #FF6B2B 0%, #ff8a5c 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
      animation: slideIn 0.6s ease-out 0.4s backwards;
    }

    @keyframes slideIn {
      from {
        opacity: 0;
        transform: translateY(-10px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    p {
      font-size: 18px;
      color: #a0a0a0;
      line-height: 1.6;
      animation: slideIn 0.6s ease-out 0.5s backwards;
    }

    .brand {
      margin-top: 40px;
      padding-top: 30px;
      border-top: 1px solid #2a2a2a;
      animation: slideIn 0.6s ease-out 0.6s backwards;
    }

    .brand-text {
      font-size: 14px;
      color: #666;
      font-weight: 500;
      letter-spacing: 0.5px;
    }

    .fennec-text {
      color: #FF6B2B;
      font-weight: 700;
    }

    @media (max-width: 480px) {
      .card {
        padding: 40px 24px;
      }

      h1 {
        font-size: 28px;
      }

      p {
        font-size: 16px;
      }

      .success-icon {
        width: 100px;
        height: 100px;
      }

      .fennec-icon {
        width: 60px;
        height: 60px;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="card">
      <div class="logo">
        <svg class="fennec-icon" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
          <!-- Stylized geometric fox head -->
          <path d="M50 10 L25 35 L25 55 L35 65 L50 75 L65 65 L75 55 L75 35 Z" fill="#FF6B2B" opacity="0.2"/>
          <path d="M50 10 L25 35 L35 45 L50 35 L65 45 L75 35 Z" fill="#FF6B2B"/>
          <!-- Ears -->
          <path d="M25 35 L20 20 L30 30 Z" fill="#ff8a5c"/>
          <path d="M75 35 L80 20 L70 30 Z" fill="#ff8a5c"/>
          <!-- Eyes -->
          <circle cx="40" cy="45" r="3" fill="#0a0a0a"/>
          <circle cx="60" cy="45" r="3" fill="#0a0a0a"/>
          <!-- Nose -->
          <path d="M50 55 L45 50 L55 50 Z" fill="#0a0a0a"/>
        </svg>
      </div>

      <div class="success-icon">
        <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
          <circle class="checkmark-circle" cx="60" cy="60" r="54"/>
          <polyline class="checkmark-check" points="35,60 52,77 85,44"/>
        </svg>
      </div>

      <h1>Authenticated!</h1>
      <p>You're signed in to Fennec CLI.<br>You can close this tab.</p>

      <div class="brand">
        <p class="brand-text">Powered by <span class="fennec-text">Fennec</span></p>
      </div>
    </div>
  </div>
</body>
</html>`);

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
