import type { AutoDevContext } from '../types.js';

export function toClaudeCodeFormat(ctx: AutoDevContext): string {
  const lines: string[] = [];

  // Project overview
  lines.push(`# ${ctx.project.name}`);
  lines.push('');
  lines.push(ctx.project.description);
  lines.push('');

  // Architecture
  lines.push('## Architecture');
  lines.push('');
  lines.push(`- **Style:** ${ctx.project.architecture.style}`);
  lines.push(`- **Languages:** ${ctx.project.architecture.languages.join(', ')}`);
  lines.push(`- **Frameworks:** ${ctx.project.architecture.frameworks.join(', ')}`);
  lines.push('');
  if (Object.keys(ctx.project.architecture.keyDirectories).length > 0) {
    lines.push('### Key Directories');
    lines.push('');
    for (const [dir, desc] of Object.entries(ctx.project.architecture.keyDirectories)) {
      lines.push(`- \`${dir}\` — ${desc}`);
    }
    lines.push('');
  }

  // Current task
  lines.push('## Current Task');
  lines.push('');
  lines.push(`**${ctx.task.title}** (${ctx.task.id})`);
  lines.push('');
  lines.push(`Type: ${ctx.task.type} | Priority: ${ctx.task.priority}`);
  lines.push('');
  lines.push(ctx.task.description);
  lines.push('');
  if (ctx.task.acceptanceCriteria.length > 0) {
    lines.push('### Acceptance Criteria');
    lines.push('');
    for (const criterion of ctx.task.acceptanceCriteria) {
      lines.push(`- [ ] ${criterion}`);
    }
    lines.push('');
  }

  // Conventions
  if (ctx.project.conventions.length > 0) {
    lines.push('## Conventions');
    lines.push('');
    for (const conv of ctx.project.conventions) {
      lines.push(`### ${conv.name}`);
      lines.push('');
      lines.push(conv.description);
      lines.push('');
      if (conv.examples.length > 0) {
        for (const example of conv.examples) {
          lines.push(`- ${example}`);
        }
        lines.push('');
      }
    }
  }

  // Guardrails
  lines.push('## Guardrails');
  lines.push('');
  if (ctx.guardrails.protectedPaths.length > 0) {
    lines.push('**Protected paths (do not modify):**');
    for (const p of ctx.guardrails.protectedPaths) {
      lines.push(`- \`${p}\``);
    }
    lines.push('');
  }
  if (ctx.guardrails.forbiddenPaths.length > 0) {
    lines.push('**Forbidden paths (do not access):**');
    for (const p of ctx.guardrails.forbiddenPaths) {
      lines.push(`- \`${p}\``);
    }
    lines.push('');
  }
  if (ctx.guardrails.requiredChecks.length > 0) {
    lines.push('**Required checks before completing:**');
    for (const check of ctx.guardrails.requiredChecks) {
      lines.push(`- ${check}`);
    }
    lines.push('');
  }
  lines.push(`**Max files changed:** ${ctx.guardrails.maxFilesChanged}`);
  lines.push('');
  if (ctx.guardrails.agentInstructions.length > 0) {
    lines.push('**Instructions:**');
    for (const instruction of ctx.guardrails.agentInstructions) {
      lines.push(`- ${instruction}`);
    }
    lines.push('');
  }

  // Active work warnings
  if (ctx.activeWork.length > 0) {
    lines.push('## Active Work (Conflict Awareness)');
    lines.push('');
    lines.push('> Other developers/agents are currently working on the following. Be aware of potential conflicts.');
    lines.push('');
    for (const work of ctx.activeWork) {
      lines.push(`### ${work.taskTitle} (${work.taskId})`);
      lines.push('');
      lines.push(`- **Assigned to:** ${work.assignedTo}`);
      lines.push(`- **Branch:** \`${work.branch}\``);
      lines.push(`- **Status:** ${work.status}`);
      lines.push(`- **Conflict risk:** ${work.conflictRisk}`);
      if (work.filesBeingModified.length > 0) {
        lines.push('- **Files being modified:**');
        for (const f of work.filesBeingModified) {
          lines.push(`  - \`${f}\``);
        }
      }
      lines.push('');
    }
  }

  // Relevant decisions
  if (ctx.project.relevantDecisions.length > 0) {
    lines.push('## Relevant Decisions');
    lines.push('');
    for (const decision of ctx.project.relevantDecisions) {
      lines.push(`- **${decision.title}** (${decision.date}): ${decision.summary}`);
    }
    lines.push('');
  }

  // Business context
  if (ctx.businessContext.businessReason) {
    lines.push('## Business Context');
    lines.push('');
    lines.push(`**Reason:** ${ctx.businessContext.businessReason}`);
    if (ctx.businessContext.customerFeedback) {
      lines.push(`**Customer feedback:** ${ctx.businessContext.customerFeedback}`);
    }
    lines.push(`**Impact level:** ${ctx.businessContext.impactLevel}`);
    if (ctx.businessContext.deadline) {
      lines.push(`**Deadline:** ${ctx.businessContext.deadline}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
