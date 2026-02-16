import type { HarnessDefinition } from "./types.js";

/**
 * Extract version string from common version output patterns.
 */
function parseVersionGeneric(output: string): string | null {
  // Match patterns like "v1.2.3", "1.2.3", "tool v1.2.3", etc.
  const match = output.match(/v?(\d+\.\d+(?:\.\d+)?(?:-[\w.]+)?)/);
  return match ? match[1]! : null;
}

export const HARNESS_DEFINITIONS: HarnessDefinition[] = [
  {
    id: "claude",
    name: "Claude Code",
    command: "claude",
    versionFlag: "--version",
    versionParser: parseVersionGeneric,
    capabilities: {
      streaming: true,
      sessionResume: true,
      mcpSupport: true,
      systemPrompt: true,
      permissionModes: true,
    },
  },
  {
    id: "gemini",
    name: "Gemini CLI",
    command: "gemini",
    versionFlag: "--version",
    versionParser: parseVersionGeneric,
    capabilities: {
      streaming: true,
      sessionResume: true,
      mcpSupport: false,
      systemPrompt: false,
      permissionModes: true,
    },
  },
  {
    id: "codex",
    name: "OpenAI Codex",
    command: "codex",
    versionFlag: "--version",
    versionParser: parseVersionGeneric,
    capabilities: {
      streaming: true,
      sessionResume: false,
      mcpSupport: false,
      systemPrompt: false,
      permissionModes: true,
    },
  },
  {
    id: "amp",
    name: "Amp (Sourcegraph)",
    command: "amp",
    versionFlag: "--version",
    versionParser: parseVersionGeneric,
    capabilities: {
      streaming: true,
      sessionResume: false,
      mcpSupport: false,
      systemPrompt: false,
      permissionModes: true,
    },
  },
  {
    id: "opencode",
    name: "OpenCode",
    command: "opencode",
    versionFlag: "--version",
    versionParser: parseVersionGeneric,
    capabilities: {
      streaming: true,
      sessionResume: false,
      mcpSupport: false,
      systemPrompt: false,
      permissionModes: false,
    },
  },
];
