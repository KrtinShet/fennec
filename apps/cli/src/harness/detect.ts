import { execSync } from "node:child_process";
import type { HarnessInfo } from "./types.js";
import { HARNESS_DEFINITIONS } from "./registry.js";

/**
 * Check if a command exists on the system PATH.
 */
function commandExists(command: string): boolean {
  try {
    execSync(`which ${command}`, { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

/**
 * Get the version of a command using its version flag.
 */
function getVersion(
  command: string,
  versionFlag: string,
  parser: (output: string) => string | null,
): string | null {
  try {
    const output = execSync(`${command} ${versionFlag}`, {
      stdio: "pipe",
      timeout: 5000,
    })
      .toString()
      .trim();
    return parser(output);
  } catch {
    return null;
  }
}

/**
 * Detect all available harnesses on the system.
 */
export function detectHarnesses(): HarnessInfo[] {
  return HARNESS_DEFINITIONS.map((def) => {
    const detected = commandExists(def.command);
    const version = detected
      ? getVersion(def.command, def.versionFlag, def.versionParser)
      : null;

    return {
      id: def.id,
      name: def.name,
      command: def.command,
      version,
      detected,
      capabilities: def.capabilities,
    };
  });
}

/**
 * Detect only available (installed) harnesses.
 */
export function detectAvailableHarnesses(): HarnessInfo[] {
  return detectHarnesses().filter((h) => h.detected);
}
