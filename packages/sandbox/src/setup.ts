import { nanoid } from "nanoid";
import type { ISandboxSession, SandboxSetupOptions } from "./types.js";
import { makeEmitter } from "./emitter.js";

/** Escape a string for safe use inside a single-quoted shell argument. */
function shellEscape(value: string): string {
  return "'" + value.replace(/'/g, "'\\''") + "'";
}

/**
 * One-time setup for a fresh sandbox:
 * - Write ~/.profile
 * - Git clone with blobless filter
 * - Git config (user.name, user.email, core.pager)
 * - Create feature branch
 * - Git clean
 */
export async function setupSandboxOneTime(
  session: ISandboxSession,
  options: SandboxSetupOptions,
): Promise<{ branchName: string }> {
  const emit = makeEmitter(session, options.onStatusUpdate);

  emit("provisioning", "Writing shell profile...");
  await session.writeTextFile(
    `${session.homeDir}/.profile`,
    [
      "export FENNEC=true",
      `export HOME=${session.homeDir}`,
      `export PATH=$HOME/.local/bin:$PATH`,
      "",
    ].join("\n"),
  );

  // Git clone with blobless filter
  emit("provisioning", "Cloning repository...");
  const cloneUrl = options.ghToken
    ? options.repoUrl.replace(
        "https://",
        `https://x-access-token:${options.ghToken}@`,
      )
    : options.repoUrl;

  await cloneWithRetry(
    session,
    `git clone --filter=blob:none --no-recurse-submodules ${shellEscape(cloneUrl)} ${shellEscape(session.repoDir)}`,
    options.ghToken,
  );

  // Git config
  emit("provisioning", "Configuring git...");
  const gitUser = options.gitUser ?? {
    name: "Fennec",
    email: "fennec@fennec.dev",
  };
  const repoArg = shellEscape(session.repoDir);
  await session.runCommand(
    [
      `git -C ${repoArg} config user.name ${shellEscape(gitUser.name)}`,
      `git -C ${repoArg} config user.email ${shellEscape(gitUser.email)}`,
      `git -C ${repoArg} config core.pager cat`,
    ].join(" && "),
  );

  // Create feature branch
  const branchHash = nanoid(6);
  const branchName = `fennec/${options.threadId}-${branchHash}`;
  emit("provisioning", `Creating branch ${branchName}...`);

  if (options.branch) {
    await session.runCommand(
      `git -C ${repoArg} checkout -b ${shellEscape(branchName)} origin/${shellEscape(options.branch)}`,
    );
  } else {
    await session.runCommand(
      `git -C ${repoArg} checkout -b ${shellEscape(branchName)}`,
    );
  }

  // Git clean
  await session.runCommand(`git -C ${repoArg} clean -fxd`);

  emit("running", "One-time setup complete");
  return { branchName };
}

/**
 * Setup that runs every time a sandbox resumes:
 * - Write git credentials
 * - Update agent config files
 */
export async function setupSandboxEveryTime(
  session: ISandboxSession,
  options: SandboxSetupOptions,
): Promise<void> {
  const emit = makeEmitter(session, options.onStatusUpdate);

  emit("booting", "Refreshing credentials...");

  // Write git credentials if token provided
  if (options.ghToken) {
    await session.writeTextFile(
      `${session.homeDir}/.git-credentials`,
      `https://x-access-token:${options.ghToken}@github.com\n`,
    );
    await session.runCommand(
      `git -C ${session.repoDir} config credential.helper "store --file=${session.homeDir}/.git-credentials"`,
    );
  }

  emit("running", "Every-time setup complete");
}

/** Strip tokens from a string to prevent credential leakage in logs/errors. */
function stripToken(text: string, token?: string): string {
  if (!token) return text;
  return text.replaceAll(token, "***");
}

/** Retry a git clone up to maxRetries times on network-like errors. */
async function cloneWithRetry(
  session: ISandboxSession,
  cloneCommand: string,
  token?: string,
  maxRetries = 3,
): Promise<void> {
  const delays = [2000, 5000, 10000];

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const result = await session.runCommand(cloneCommand);

    if (result.exitCode === 0) return;

    const isNetworkError = isRetryableCloneError(result.stderr);

    if (!isNetworkError || attempt === maxRetries) {
      throw new Error(`Git clone failed: ${stripToken(result.stderr, token)}`);
    }

    const delay = delays[attempt] ?? delays[delays.length - 1]!;
    console.log(
      `[sandbox-setup] Clone attempt ${attempt + 1} failed (network error), retrying in ${delay}ms...`,
    );
    await sleep(delay);
  }
}

function isRetryableCloneError(stderr: string): boolean {
  const retryablePatterns = [
    "Could not resolve host",
    "Connection timed out",
    "Connection refused",
    "SSL",
    "unable to access",
    "Failed to connect",
    "network",
    "timeout",
    "ETIMEDOUT",
    "ECONNRESET",
    "ECONNREFUSED",
  ];
  const lower = stderr.toLowerCase();
  return retryablePatterns.some((p) => lower.includes(p.toLowerCase()));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
