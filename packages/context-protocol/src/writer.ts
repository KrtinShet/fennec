import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AutoDevContext, AgentAdapter } from './types.js';
import { adaptContext } from './adapters/index.js';

const CONTEXT_FILENAME = '.autodev-context.json';

const AGENT_FILENAMES: Record<AgentAdapter, string> = {
  'claude-code': 'CLAUDE.md',
  codex: 'AGENTS.md',
  generic: 'AGENT_CONTEXT.md',
};

export async function writeContextFile(
  ctx: AutoDevContext,
  projectPath: string,
): Promise<string> {
  const filePath = join(projectPath, CONTEXT_FILENAME);
  const content = JSON.stringify(ctx, null, 2);
  await writeFile(filePath, content, 'utf-8');
  return filePath;
}

export async function writeAgentContext(
  ctx: AutoDevContext,
  projectPath: string,
  agent: AgentAdapter,
): Promise<string> {
  const filename = AGENT_FILENAMES[agent];
  const filePath = join(projectPath, filename);
  const content = adaptContext(ctx, agent);
  await writeFile(filePath, content, 'utf-8');
  return filePath;
}
