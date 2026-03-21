/**
 * Claude Code hook configuration generator.
 *
 * When a project is initialized with `fennec init --update-claude-md`, this
 * module generates a `.claude/settings.json` hooks configuration that runs
 * `fennec context build` before each Claude Code session.  This ensures
 * agents always start with fresh, up-to-date context (task state, active work,
 * guardrails, etc.).
 *
 * Claude Code hooks are configured in `.claude/settings.json` under the
 * `hooks` key.  Each hook specifies a lifecycle event and a command to run.
 *
 * @see https://docs.anthropic.com/en/docs/claude-code/hooks
 */

import { writeFile, readFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

// --- Public types ---

export interface ClaudeCodeHookConfig {
  preSession: {
    command: string;
    description: string;
  };
  postSession: {
    command: string;
    description: string;
  };
}

/**
 * Claude Code settings.json hooks structure.
 * Maps lifecycle events to arrays of hook commands.
 */
interface ClaudeCodeSettingsHooks {
  PreToolUse?: HookEntry[];
  PostToolUse?: HookEntry[];
  Notification?: HookEntry[];
  Stop?: HookEntry[];
  SubagentStop?: HookEntry[];
}

interface HookEntry {
  matcher: string;
  hooks: HookCommand[];
}

interface HookCommand {
  type: "command";
  command: string;
}

interface ClaudeCodeSettings {
  hooks?: ClaudeCodeSettingsHooks;
  [key: string]: unknown;
}

// --- Hook config generation ---

/**
 * Generate hook configuration for a fennec-managed project.
 *
 * The preSession hook calls `fennec context build` to refresh the CLAUDE.md
 * context file before the agent begins work.  The postSession hook calls
 * `fennec context build --notify` to update context and emit a notification
 * after the session completes.
 */
export function generateHookConfig(
  projectId: string,
  projectPath: string,
): ClaudeCodeHookConfig {
  const preCommand = `fennec context build --project-id ${projectId} --project-path ${projectPath}`;
  const postCommand = `fennec context build --project-id ${projectId} --project-path ${projectPath} --notify`;

  return {
    preSession: {
      command: preCommand,
      description: `Refresh fennec context for project ${projectId} before Claude Code session`,
    },
    postSession: {
      command: postCommand,
      description: `Update fennec context and notify after Claude Code session for project ${projectId}`,
    },
  };
}

/**
 * Install Claude Code hooks into the project's `.claude/settings.json`.
 *
 * This merges fennec hooks into any existing settings file, preserving
 * user-defined hooks.  If the `.claude` directory or settings file does
 * not exist, they are created.
 *
 * Hook installation:
 * - PreToolUse with matcher "" (all tools): runs `fennec context build`
 * - Stop with matcher "": runs post-session context update
 */
export async function installHooks(
  projectPath: string,
  config: ClaudeCodeHookConfig,
): Promise<void> {
  const claudeDir = join(projectPath, ".claude");
  const settingsPath = join(claudeDir, "settings.json");

  // Ensure .claude directory exists
  await mkdir(claudeDir, { recursive: true });

  // Load existing settings or start fresh
  let settings: ClaudeCodeSettings = {};
  try {
    const raw = await readFile(settingsPath, "utf-8");
    settings = JSON.parse(raw) as ClaudeCodeSettings;
  } catch {
    // File doesn't exist or is invalid JSON — start fresh
  }

  // Initialize hooks object if needed
  if (!settings.hooks) {
    settings.hooks = {};
  }

  const hooks = settings.hooks;

  // Add pre-session hook (PreToolUse with empty matcher fires before every tool)
  const preHookCommand: HookCommand = {
    type: "command",
    command: config.preSession.command,
  };

  const preEntry: HookEntry = {
    matcher: "",
    hooks: [preHookCommand],
  };

  // Merge: replace any existing fennec pre-session hook, keep others
  hooks.PreToolUse = mergeHookEntries(
    hooks.PreToolUse ?? [],
    preEntry,
    "fennec context build",
  );

  // Add post-session hook (Stop fires when the agent stops)
  const postHookCommand: HookCommand = {
    type: "command",
    command: config.postSession.command,
  };

  const postEntry: HookEntry = {
    matcher: "",
    hooks: [postHookCommand],
  };

  hooks.Stop = mergeHookEntries(
    hooks.Stop ?? [],
    postEntry,
    "fennec context build",
  );

  // Write settings back
  await writeFile(settingsPath, JSON.stringify(settings, null, 2) + "\n", "utf-8");
}

/**
 * Merge a new hook entry into an existing array of entries.
 * Replaces any entry whose hooks contain a command matching `identifierSubstring`.
 * If no match is found, appends the new entry.
 */
function mergeHookEntries(
  existing: HookEntry[],
  newEntry: HookEntry,
  identifierSubstring: string,
): HookEntry[] {
  const result: HookEntry[] = [];
  let replaced = false;

  for (const entry of existing) {
    const isFennecEntry = entry.hooks.some(
      (h) => h.type === "command" && h.command.includes(identifierSubstring),
    );
    if (isFennecEntry) {
      result.push(newEntry);
      replaced = true;
    } else {
      result.push(entry);
    }
  }

  if (!replaced) {
    result.push(newEntry);
  }

  return result;
}
