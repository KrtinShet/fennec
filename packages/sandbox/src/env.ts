/** Build the environment variable map for a sandbox session. */
export function getSandboxEnv(options: {
  ghToken?: string;
  userEnvVars?: Record<string, string>;
  agentCredentials?: Record<string, string>;
  overrides?: Record<string, string>;
}): Record<string, string> {
  const env: Record<string, string> = {
    FENNEC: "true",
    TERM: "xterm-256color",
    LANG: "en_US.UTF-8",
  };

  // GitHub token
  if (options.ghToken) {
    env.GH_TOKEN = options.ghToken;
    env.GITHUB_TOKEN = options.ghToken;
  }

  // User-defined env vars
  if (options.userEnvVars) {
    Object.assign(env, options.userEnvVars);
  }

  // Agent credentials (API keys, etc.)
  if (options.agentCredentials) {
    Object.assign(env, options.agentCredentials);
  }

  // Explicit overrides take highest priority
  if (options.overrides) {
    Object.assign(env, options.overrides);
  }

  return env;
}
