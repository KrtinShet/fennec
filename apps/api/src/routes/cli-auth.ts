import { Hono } from "hono";
import { createAuth } from "@fennec/auth";
import { getDb } from "../lib/db";

const app = new Hono();

/**
 * GET /auth/cli?callback=<url>
 *
 * Browser-based CLI login flow:
 * 1. CLI starts local HTTP server, opens browser to this URL
 * 2. If user has a valid session cookie → redirect to callback with token
 * 3. If not → render a login page (email/password + GitHub OAuth)
 * 4. After login → redirect to callback with token + userId
 */
app.get("/auth/cli", async (c) => {
  const callback = c.req.query("callback");
  if (!callback) {
    return c.text("Missing callback parameter", 400);
  }

  // Validate callback is a localhost URL (security: prevent open redirect)
  try {
    const cbUrl = new URL(callback);
    if (cbUrl.hostname !== "localhost" && cbUrl.hostname !== "127.0.0.1") {
      return c.text("Callback must be a localhost URL", 400);
    }
  } catch {
    return c.text("Invalid callback URL", 400);
  }

  // Check if user already has a valid session
  // Parse cookie manually to preserve URL-encoded token (getCookie decodes it)
  const rawCookie = c.req.header("cookie") ?? "";
  const tokenMatch = rawCookie.match(/better-auth\.session_token=([^\s;]+)/);
  const rawSessionToken = tokenMatch?.[1];

  if (rawSessionToken) {
    const auth = createAuth(getDb());
    const session = await auth.api.getSession({
      headers: c.req.raw.headers,
    });
    if (session) {
      // Build redirect manually to preserve token encoding
      const sep = callback.includes("?") ? "&" : "?";
      const redirectUrl = `${callback}${sep}token=${rawSessionToken}&userId=${session.user.id}`;
      return c.redirect(redirectUrl);
    }
  }

  // No valid session — render login page
  const apiBase = `${c.req.url.split("/api/")[0]}/api`;
  return c.html(renderLoginPage(callback, apiBase));
});

function renderLoginPage(callback: string, apiBase: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Fennec — Sign In</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }

    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    @keyframes glow {
      0%, 100% { opacity: 0.6; }
      50% { opacity: 1; }
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Inter", sans-serif;
      background: radial-gradient(ellipse at top, #1a0f0a 0%, #0a0a0a 50%, #000000 100%);
      color: #e5e5e5;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      padding: 20px;
      position: relative;
      overflow: hidden;
    }

    body::before {
      content: "";
      position: absolute;
      top: -50%;
      left: 50%;
      transform: translateX(-50%);
      width: 600px;
      height: 600px;
      background: radial-gradient(circle, rgba(255, 107, 43, 0.15) 0%, transparent 70%);
      animation: glow 4s ease-in-out infinite;
      pointer-events: none;
    }

    .card {
      background: linear-gradient(145deg, rgba(23, 23, 23, 0.95) 0%, rgba(17, 17, 17, 0.95) 100%);
      border: 1px solid rgba(255, 107, 43, 0.2);
      border-radius: 20px;
      padding: 48px 40px;
      width: 420px;
      max-width: 100%;
      box-shadow:
        0 20px 60px rgba(0, 0, 0, 0.5),
        0 0 80px rgba(255, 107, 43, 0.1),
        inset 0 1px 0 rgba(255, 255, 255, 0.05);
      backdrop-filter: blur(10px);
      animation: fadeIn 0.6s ease-out;
      position: relative;
      z-index: 1;
    }

    .logo-container {
      text-align: center;
      margin-bottom: 12px;
    }

    .fox-icon {
      width: 56px;
      height: 56px;
      margin: 0 auto 16px;
      filter: drop-shadow(0 4px 12px rgba(255, 107, 43, 0.3));
    }

    .logo {
      text-align: center;
      margin-bottom: 8px;
      font-size: 32px;
      font-weight: 700;
      letter-spacing: -0.5px;
      background: linear-gradient(135deg, #FF6B2B 0%, #FF8F5C 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
    }

    .subtitle {
      text-align: center;
      color: #a3a3a3;
      font-size: 14px;
      margin-bottom: 36px;
      font-weight: 500;
    }

    label {
      display: block;
      font-size: 13px;
      color: #d4d4d4;
      margin-bottom: 8px;
      font-weight: 500;
      letter-spacing: 0.3px;
    }

    input[type="email"], input[type="password"] {
      width: 100%;
      padding: 12px 16px;
      background: rgba(10, 10, 10, 0.6);
      border: 1.5px solid #333;
      border-radius: 10px;
      color: #e5e5e5;
      font-size: 15px;
      margin-bottom: 20px;
      outline: none;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      font-family: inherit;
    }

    input:focus {
      border-color: #FF6B2B;
      background: rgba(10, 10, 10, 0.8);
      box-shadow: 0 0 0 3px rgba(255, 107, 43, 0.1);
      transform: translateY(-1px);
    }

    input::placeholder {
      color: #666;
    }

    .btn {
      width: 100%;
      padding: 13px 20px;
      border: none;
      border-radius: 10px;
      font-size: 15px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      font-family: inherit;
      position: relative;
      overflow: hidden;
    }

    .btn::before {
      content: "";
      position: absolute;
      top: 50%;
      left: 50%;
      width: 0;
      height: 0;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.1);
      transform: translate(-50%, -50%);
      transition: width 0.6s, height 0.6s;
    }

    .btn:hover::before {
      width: 300px;
      height: 300px;
    }

    .btn:active {
      transform: scale(0.98);
    }

    .btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
      transform: none;
    }

    .btn-primary {
      background: linear-gradient(135deg, #FF6B2B 0%, #FF8F5C 100%);
      color: #fff;
      box-shadow: 0 4px 15px rgba(255, 107, 43, 0.3);
    }

    .btn-primary:hover:not(:disabled) {
      box-shadow: 0 6px 20px rgba(255, 107, 43, 0.4);
      transform: translateY(-2px);
    }

    .btn-github {
      background: linear-gradient(145deg, #2d333b 0%, #24292e 100%);
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      text-decoration: none;
      box-shadow: 0 4px 15px rgba(0, 0, 0, 0.3);
      margin-bottom: 8px;
    }

    .btn-github:hover {
      background: linear-gradient(145deg, #383e47 0%, #2d333b 100%);
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.4);
      transform: translateY(-2px);
    }

    .divider {
      display: flex;
      align-items: center;
      gap: 16px;
      margin: 28px 0;
      color: #666;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      font-weight: 500;
    }

    .divider::before, .divider::after {
      content: "";
      flex: 1;
      height: 1px;
      background: linear-gradient(90deg, transparent, #333, transparent);
    }

    .error {
      background: rgba(127, 29, 29, 0.2);
      border: 1px solid rgba(239, 68, 68, 0.4);
      color: #fca5a5;
      padding: 12px 16px;
      border-radius: 10px;
      font-size: 13px;
      margin-bottom: 20px;
      display: none;
      animation: fadeIn 0.3s ease-out;
      font-weight: 500;
    }

    .success {
      text-align: center;
      color: #4ade80;
      font-size: 15px;
      margin-top: 12px;
      font-weight: 600;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
    }

    .github-icon {
      width: 20px;
      height: 20px;
      fill: #fff;
      position: relative;
      z-index: 1;
    }

    .spinner {
      width: 16px;
      height: 16px;
      border: 2px solid rgba(255, 255, 255, 0.3);
      border-top-color: #fff;
      border-radius: 50%;
      animation: spin 0.6s linear infinite;
    }

    @media (max-width: 480px) {
      .card {
        padding: 36px 28px;
      }

      .logo {
        font-size: 28px;
      }

      .fox-icon {
        width: 48px;
        height: 48px;
      }
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="logo-container">
      <svg class="fox-icon" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
        <!-- Stylized Fennec Fox Icon -->
        <!-- Ears -->
        <path d="M 20 8 Q 16 14 18 22 L 14 20 Q 10 26 14 32 L 20 28 Q 22 18 20 8 Z" fill="#FF6B2B" opacity="0.9"/>
        <path d="M 44 8 Q 48 14 46 22 L 50 20 Q 54 26 50 32 L 44 28 Q 42 18 44 8 Z" fill="#FF6B2B" opacity="0.9"/>
        <!-- Inner ear -->
        <path d="M 21 12 Q 19 16 20 22 L 18 21 Q 16 24 18 28 L 21 26 Q 22 19 21 12 Z" fill="#FF8F5C"/>
        <path d="M 43 12 Q 45 16 44 22 L 46 21 Q 48 24 46 28 L 43 26 Q 42 19 43 12 Z" fill="#FF8F5C"/>
        <!-- Head -->
        <circle cx="32" cy="35" r="18" fill="#FF6B2B"/>
        <!-- Snout -->
        <ellipse cx="32" cy="42" rx="10" ry="8" fill="#FF8F5C"/>
        <!-- Eyes -->
        <circle cx="26" cy="32" r="3" fill="#1a1a1a"/>
        <circle cx="38" cy="32" r="3" fill="#1a1a1a"/>
        <circle cx="27" cy="31" r="1.2" fill="#fff"/>
        <circle cx="39" cy="31" r="1.2" fill="#fff"/>
        <!-- Nose -->
        <circle cx="32" cy="40" r="2" fill="#1a1a1a"/>
        <!-- Whisker dots -->
        <circle cx="20" cy="36" r="0.8" fill="#1a1a1a"/>
        <circle cx="44" cy="36" r="0.8" fill="#1a1a1a"/>
      </svg>
    </div>

    <div class="logo">Fennec</div>
    <div class="subtitle">Authorizing CLI...</div>

    <div id="error" class="error"></div>

    <form id="loginForm" onsubmit="return handleLogin(event)">
      <label for="email">Email</label>
      <input type="email" id="email" name="email" required autocomplete="email" />

      <label for="password">Password</label>
      <input type="password" id="password" name="password" required autocomplete="current-password" />

      <button type="submit" class="btn btn-primary" id="submitBtn">
        <span id="btnText">Sign In</span>
      </button>
    </form>

    <div class="divider">or</div>

    <a href="${apiBase}/auth/sign-in/social?provider=github&callbackURL=${encodeURIComponent(`${apiBase}/auth/cli?callback=${encodeURIComponent(callback)}`)}"
       class="btn btn-github">
      <svg class="github-icon" viewBox="0 0 16 16"><path fill-rule="evenodd" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>
      Continue with GitHub
    </a>

    <div id="successMsg" class="success" style="display:none">
      <div class="spinner"></div>
      Redirecting to CLI...
    </div>
  </div>

  <script>
    const API_BASE = ${JSON.stringify(apiBase)};
    const CALLBACK = ${JSON.stringify(callback)};

    async function handleLogin(e) {
      e.preventDefault();
      const errorEl = document.getElementById("error");
      const submitBtn = document.getElementById("submitBtn");
      errorEl.style.display = "none";
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<div class="spinner" style="margin: 0 auto;"></div>';

      try {
        const res = await fetch(API_BASE + "/auth/sign-in/email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            email: document.getElementById("email").value,
            password: document.getElementById("password").value,
          }),
        });

        const data = await res.json();

        if (!res.ok || data.code) {
          throw new Error(data.message || "Invalid email or password");
        }

        // Prefer set-auth-token header (preserves URL encoding) over JSON body
        const rawToken = res.headers.get("set-auth-token") || data.token;
        const userId = data.user?.id;

        if (!rawToken) {
          throw new Error("No token received from server");
        }

        document.getElementById("successMsg").style.display = "flex";
        document.getElementById("loginForm").style.display = "none";

        // Build redirect manually to preserve token encoding
        const sep = CALLBACK.includes("?") ? "&" : "?";
        const redirectUrl = CALLBACK + sep + "token=" + rawToken + (userId ? "&userId=" + userId : "");
        window.location.href = redirectUrl;
      } catch (err) {
        errorEl.textContent = err.message;
        errorEl.style.display = "block";
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<span id="btnText">Sign In</span>';
      }
    }
  </script>
</body>
</html>`;
}

export default app;
