export { parseProtocolEvent, validateAgentInput } from "./schema.js";
export {
  normalizeClaudeOutput,
  normalizeOpenAISSE,
  normalizeGeminiStream,
  validateProtocolEvent,
} from "./normalize.js";
export { ClaudeCliAdapter } from "../adapters/claude-protocol-adapter.js";
export type { ClaudeCliAdapterOptions } from "../adapters/claude-protocol-adapter.js";
