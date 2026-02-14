import { describe, it, expect } from "vitest";
import { getSandboxEnv } from "../env.js";

describe("getSandboxEnv", () => {
  it("includes base env vars", () => {
    const env = getSandboxEnv({});
    expect(env.FENNEC).toBe("true");
    expect(env.TERM).toBe("xterm-256color");
  });

  it("includes GitHub token", () => {
    const env = getSandboxEnv({ ghToken: "ghp_test123" });
    expect(env.GH_TOKEN).toBe("ghp_test123");
    expect(env.GITHUB_TOKEN).toBe("ghp_test123");
  });

  it("merges user env vars", () => {
    const env = getSandboxEnv({
      userEnvVars: { MY_VAR: "hello", NODE_ENV: "test" },
    });
    expect(env.MY_VAR).toBe("hello");
    expect(env.NODE_ENV).toBe("test");
  });

  it("overrides take highest priority", () => {
    const env = getSandboxEnv({
      userEnvVars: { KEY: "user" },
      agentCredentials: { KEY: "agent" },
      overrides: { KEY: "override" },
    });
    expect(env.KEY).toBe("override");
  });

  it("omits GitHub tokens when not provided", () => {
    const env = getSandboxEnv({});
    expect(env.GH_TOKEN).toBeUndefined();
    expect(env.GITHUB_TOKEN).toBeUndefined();
  });
});
