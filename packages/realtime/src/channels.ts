/**
 * PostgreSQL LISTEN/NOTIFY channel naming convention.
 *
 * Channel names have a max length of 63 bytes (PostgreSQL identifier limit).
 * All channels are prefixed with `fennec:` for namespacing.
 */

export const MAX_CHANNEL_LENGTH = 63;

// ─── Channel Types ──────────────────────────────────────────

export type EventChannelType =
  | "turns"
  | "tasks"
  | "execution"
  | "conversation"
  | "client";

// ─── Channel Patterns ───────────────────────────────────────

const CHANNEL_PREFIX = "fennec";

const GLOBAL_CHANNELS = {
  turns: `${CHANNEL_PREFIX}:turns`,
  tasks: `${CHANNEL_PREFIX}:tasks`,
} as const;

// ─── Channel Builder ────────────────────────────────────────

/**
 * Build a typed PG NOTIFY channel name.
 *
 * Global channels (no id required):
 * - `channelFor("turns")`       → `"fennec:turns"`
 * - `channelFor("tasks")`       → `"fennec:tasks"`
 *
 * Scoped channels (id required):
 * - `channelFor("execution", workspaceId)`     → `"fennec:execution:{workspaceId}"`
 * - `channelFor("conversation", conversationId)` → `"fennec:conversation:{conversationId}"`
 * - `channelFor("client", sessionId)`           → `"fennec:client:{sessionId}"`
 *
 * @throws if the resulting channel name exceeds 63 characters
 */
export function channelFor(type: "turns"): string;
export function channelFor(type: "tasks"): string;
export function channelFor(type: "execution", id: string): string;
export function channelFor(type: "conversation", id: string): string;
export function channelFor(type: "client", id: string): string;
export function channelFor(type: EventChannelType, id?: string): string {
  let channel: string;

  switch (type) {
    case "turns":
      channel = GLOBAL_CHANNELS.turns;
      break;
    case "tasks":
      channel = GLOBAL_CHANNELS.tasks;
      break;
    case "execution":
    case "conversation":
    case "client":
      if (!id) {
        throw new Error(`channelFor("${type}") requires an id parameter`);
      }
      channel = `${CHANNEL_PREFIX}:${type}:${id}`;
      break;
    default: {
      const _exhaustive: never = type;
      throw new Error(`Unknown channel type: ${_exhaustive}`);
    }
  }

  if (channel.length > MAX_CHANNEL_LENGTH) {
    throw new Error(
      `Channel name exceeds ${MAX_CHANNEL_LENGTH} chars: "${channel}" (${channel.length})`,
    );
  }

  return channel;
}

// ─── Channel Parsing ────────────────────────────────────────

export interface ParsedEventChannel {
  type: EventChannelType;
  id?: string;
}

/**
 * Parse a raw PG channel name back into its typed components.
 * Returns `null` if the channel name is not a valid Fennec event channel.
 */
export function parseEventChannel(raw: string): ParsedEventChannel | null {
  if (!raw.startsWith(`${CHANNEL_PREFIX}:`)) return null;

  const rest = raw.slice(CHANNEL_PREFIX.length + 1);

  if (rest === "turns") return { type: "turns" };
  if (rest === "tasks") return { type: "tasks" };

  for (const scoped of ["execution", "conversation", "client"] as const) {
    const prefix = `${scoped}:`;
    if (rest.startsWith(prefix)) {
      const id = rest.slice(prefix.length);
      if (!id) return null;
      return { type: scoped, id };
    }
  }

  return null;
}
