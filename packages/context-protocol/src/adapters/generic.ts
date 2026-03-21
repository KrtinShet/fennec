import type { AutoDevContext } from '../types.js';

export function toGenericFormat(ctx: AutoDevContext): string {
  const lines: string[] = [];

  lines.push('# Development Context');
  lines.push('');
  lines.push(`Generated: ${ctx.generatedAt}`);
  lines.push('');

  // Project
  lines.push('## Project Overview');
  lines.push('');
  lines.push(`**${ctx.project.name}** -- ${ctx.project.description}`);
  lines.push('');
  lines.push(`- Repository: ${ctx.project.repoPath}`);
  lines.push(`- Default branch: ${ctx.project.defaultBranch}`);
  lines.push(`- Architecture: ${ctx.project.architecture.style}`);
  lines.push(`- Languages: ${ctx.project.architecture.languages.join(', ')}`);
  lines.push(`- Frameworks: ${ctx.project.architecture.frameworks.join(', ')}`);
  lines.push('');

  if (Object.keys(ctx.project.architecture.keyDirectories).length > 0) {
    lines.push('### Directory Structure');
    lines.push('');
    for (const [dir, desc] of Object.entries(ctx.project.architecture.keyDirectories)) {
      lines.push(`- \`${dir}\`: ${desc}`);
    }
    lines.push('');
  }

  // Task
  lines.push('## Task');
  lines.push('');
  lines.push(`**${ctx.task.title}**`);
  lines.push('');
  lines.push(`- ID: ${ctx.task.id}`);
  lines.push(`- Type: ${ctx.task.type}`);
  lines.push(`- Priority: ${ctx.task.priority}`);
  if (ctx.task.feedbackSource) {
    lines.push(`- Feedback source: ${ctx.task.feedbackSource}`);
  }
  lines.push('');
  lines.push(ctx.task.description);
  lines.push('');

  if (ctx.task.acceptanceCriteria.length > 0) {
    lines.push('### Acceptance Criteria');
    lines.push('');
    for (const criterion of ctx.task.acceptanceCriteria) {
      lines.push(`- ${criterion}`);
    }
    lines.push('');
  }

  if (ctx.task.relatedTasks.length > 0) {
    lines.push(`**Related tasks:** ${ctx.task.relatedTasks.join(', ')}`);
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
      if (conv.examples.length > 0) {
        lines.push('');
        for (const example of conv.examples) {
          lines.push(`- ${example}`);
        }
      }
      lines.push('');
    }
  }

  // History
  if (ctx.history.recentChanges.length > 0) {
    lines.push('## Recent Changes');
    lines.push('');
    for (const change of ctx.history.recentChanges) {
      lines.push(`- \`${change.commitHash.substring(0, 7)}\` ${change.message} (${change.author}, ${change.date})`);
    }
    lines.push('');
  }

  if (ctx.history.relatedKnowledge.length > 0) {
    lines.push('## Related Knowledge');
    lines.push('');
    for (const knowledge of ctx.history.relatedKnowledge) {
      lines.push(`### ${knowledge.topic}`);
      lines.push('');
      lines.push(knowledge.content);
      lines.push(`*Source: ${knowledge.source}*`);
      lines.push('');
    }
  }

  // Guardrails
  lines.push('## Guardrails');
  lines.push('');
  if (ctx.guardrails.protectedPaths.length > 0) {
    lines.push('**Protected paths:**');
    for (const p of ctx.guardrails.protectedPaths) {
      lines.push(`- \`${p}\``);
    }
    lines.push('');
  }
  if (ctx.guardrails.forbiddenPaths.length > 0) {
    lines.push('**Forbidden paths:**');
    for (const p of ctx.guardrails.forbiddenPaths) {
      lines.push(`- \`${p}\``);
    }
    lines.push('');
  }
  if (ctx.guardrails.requiredChecks.length > 0) {
    lines.push('**Required checks:**');
    for (const check of ctx.guardrails.requiredChecks) {
      lines.push(`- ${check}`);
    }
    lines.push('');
  }
  lines.push(`**Max files changed:** ${ctx.guardrails.maxFilesChanged}`);
  lines.push('');
  if (ctx.guardrails.agentInstructions.length > 0) {
    lines.push('**Agent instructions:**');
    for (const instruction of ctx.guardrails.agentInstructions) {
      lines.push(`- ${instruction}`);
    }
    lines.push('');
  }

  // Active work
  if (ctx.activeWork.length > 0) {
    lines.push('## Active Work');
    lines.push('');
    for (const work of ctx.activeWork) {
      lines.push(`- **${work.taskTitle}** (${work.taskId}): ${work.assignedTo} on \`${work.branch}\` [${work.status}] -- conflict risk: ${work.conflictRisk}`);
      if (work.filesBeingModified.length > 0) {
        for (const f of work.filesBeingModified) {
          lines.push(`  - \`${f}\``);
        }
      }
    }
    lines.push('');
  }

  // Cross-project impact
  if (ctx.crossProjectImpact.length > 0) {
    lines.push('## Cross-Project Impact');
    lines.push('');
    for (const impact of ctx.crossProjectImpact) {
      lines.push(`### ${impact.projectName} (${impact.dependencyType})`);
      lines.push('');
      lines.push(impact.impact);
      lines.push(`**Recommendation:** ${impact.recommendation}`);
      if (impact.affectedPaths.length > 0) {
        lines.push('Affected paths:');
        for (const p of impact.affectedPaths) {
          lines.push(`- \`${p}\``);
        }
      }
      lines.push('');
    }
  }

  // Business context
  if (ctx.businessContext.businessReason) {
    lines.push('## Business Context');
    lines.push('');
    lines.push(`**Reason:** ${ctx.businessContext.businessReason}`);
    if (ctx.businessContext.customerFeedback) {
      lines.push(`**Customer feedback:** ${ctx.businessContext.customerFeedback}`);
    }
    lines.push(`**Impact:** ${ctx.businessContext.impactLevel}`);
    if (ctx.businessContext.deadline) {
      lines.push(`**Deadline:** ${ctx.businessContext.deadline}`);
    }
    lines.push('');
  }

  // Decisions
  if (ctx.project.relevantDecisions.length > 0) {
    lines.push('## Relevant Decisions');
    lines.push('');
    for (const decision of ctx.project.relevantDecisions) {
      lines.push(`- **${decision.title}** (${decision.id}, ${decision.date}): ${decision.summary}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
