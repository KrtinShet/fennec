import type { ISandboxProvider, SandboxProvider } from "./types.js";

/**
 * Factory to get the appropriate sandbox provider.
 * Uses lazy dynamic imports to avoid loading unused SDKs.
 */
export async function getSandboxProvider(
  provider: SandboxProvider,
): Promise<ISandboxProvider> {
  switch (provider) {
    case "docker": {
      const { DockerProvider } = await import("./providers/docker.js");
      return new DockerProvider();
    }
    case "e2b": {
      const { E2BProvider } = await import("./providers/e2b.js");
      return new E2BProvider();
    }
    case "mock": {
      const { MockProvider } = await import("./providers/mock.js");
      return new MockProvider();
    }
    case "daytona": {
      const { DaytonaProvider } = await import("./providers/daytona.js");
      return new DaytonaProvider();
    }
    default:
      throw new Error(`Unknown sandbox provider: ${provider}`);
  }
}

/** Read the default provider from SANDBOX_PROVIDER env var, defaulting to "docker". */
export function getDefaultProvider(): SandboxProvider {
  const env = process.env.SANDBOX_PROVIDER;
  if (env && ["e2b", "docker", "daytona", "mock"].includes(env)) {
    return env as SandboxProvider;
  }
  return "docker";
}
