export type SandboxProvider = "e2b" | "daytona" | "docker";

export interface SandboxConfig {
  provider: SandboxProvider;
}
