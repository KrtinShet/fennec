import type { AutoDevContext, AgentAdapter } from '../types.js';
import { toClaudeCodeFormat } from './claude-code.js';
import { toCodexFormat } from './codex.js';
import { toGenericFormat } from './generic.js';

export { toClaudeCodeFormat } from './claude-code.js';
export { toCodexFormat } from './codex.js';
export { toGenericFormat } from './generic.js';

export function adaptContext(
  ctx: AutoDevContext,
  agent: AgentAdapter,
): string {
  switch (agent) {
    case 'claude-code':
      return toClaudeCodeFormat(ctx);
    case 'codex':
      return toCodexFormat(ctx);
    case 'generic':
      return toGenericFormat(ctx);
  }
}
