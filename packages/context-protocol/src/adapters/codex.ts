import type { AutoDevContext } from '../types.js';

export function toCodexFormat(ctx: AutoDevContext): string {
  const lines: string[] = [];

  // System-level instructions header
  lines.push('# Codex Instructions');
  lines.push('');

  // Project info
  lines.push('## Project');
  lines.push('');
  lines.push(`Project: ${ctx.project.name}`);
  lines.push(`Path: ${ctx.project.repoPath}`);
  lines.push(`Branch: ${ctx.project.defaultBranch}`);
  lines.push(`Description: ${ctx.project.description}`);
  lines.push('');

  // Task as a directive
  lines.push('## Task');
  lines.push('');
  lines.push(`ID: ${ctx.task.id}`);
  lines.push(`Title: ${ctx.task.title}`);
  lines.push(`Type: ${ctx.task.type}`);
  lines.push(`Priority: ${ctx.task.priority}`);
  lines.push('');
  lines.push(ctx.task.description);
  lines.push('');

  if (ctx.task.acceptanceCriteria.length > 0) {
    lines.push('### Requirements');
    lines.push('');
    for (const criterion of ctx.task.acceptanceCriteria) {
      lines.push(`- ${criterion}`);
    }
    lines.push('');
  }

  // Architecture constraints
  lines.push('## Architecture');
  lines.push('');
  lines.push(`Style: ${ctx.project.architecture.style}`);
  lines.push(`Languages: ${ctx.project.architecture.languages.join(', ')}`);
  lines.push(`Frameworks: ${ctx.project.architecture.frameworks.join(', ')}`);
  lines.push('');

  // Conventions as rules
  if (ctx.project.conventions.length > 0) {
    lines.push('## Rules');
    lines.push('');
    for (const conv of ctx.project.conventions) {
      lines.push(`### ${conv.name}`);
      lines.push('');
      lines.push(conv.description);
      if (conv.examples.length > 0) {
        lines.push('');
        lines.push('Examples:');
        for (const example of conv.examples) {
          lines.push(`  - ${example}`);
        }
      }
      lines.push('');
    }
  }

  // Constraints (guardrails)
  lines.push('## Constraints');
  lines.push('');
  if (ctx.guardrails.protectedPaths.length > 0) {
    lines.push('Do not modify these paths:');
    for (const p of ctx.guardrails.protectedPaths) {
      lines.push(`  - ${p}`);
    }
    lines.push('');
  }
  if (ctx.guardrails.forbiddenPaths.length > 0) {
    lines.push('Do not access these paths:');
    for (const p of ctx.guardrails.forbiddenPaths) {
      lines.push(`  - ${p}`);
    }
    lines.push('');
  }
  if (ctx.guardrails.requiredChecks.length > 0) {
    lines.push('Run these checks before finishing:');
    for (const check of ctx.guardrails.requiredChecks) {
      lines.push(`  - ${check}`);
    }
    lines.push('');
  }
  lines.push(`Maximum files to change: ${ctx.guardrails.maxFilesChanged}`);
  lines.push('');
  if (ctx.guardrails.agentInstructions.length > 0) {
    lines.push('Additional instructions:');
    for (const instruction of ctx.guardrails.agentInstructions) {
      lines.push(`  - ${instruction}`);
    }
    lines.push('');
  }

  // Active work awareness
  if (ctx.activeWork.length > 0) {
    lines.push('## Active Work');
    lines.push('');
    lines.push('Be aware of concurrent work to avoid conflicts:');
    lines.push('');
    for (const work of ctx.activeWork) {
      lines.push(`- ${work.taskTitle} (${work.taskId}) by ${work.assignedTo} on \`${work.branch}\` [${work.status}, risk: ${work.conflictRisk}]`);
      if (work.filesBeingModified.length > 0) {
        lines.push(`  Files: ${work.filesBeingModified.join(', ')}`);
      }
    }
    lines.push('');
  }

  // Cross-project impact
  if (ctx.crossProjectImpact.length > 0) {
    lines.push('## Cross-Project Impact');
    lines.push('');
    for (const impact of ctx.crossProjectImpact) {
      lines.push(`- **${impact.projectName}** (${impact.dependencyType}): ${impact.impact}`);
      lines.push(`  Recommendation: ${impact.recommendation}`);
    }
    lines.push('');
  }

  // Business context
  if (ctx.businessContext.businessReason) {
    lines.push('## Context');
    lines.push('');
    lines.push(`Reason: ${ctx.businessContext.businessReason}`);
    if (ctx.businessContext.customerFeedback) {
      lines.push(`Feedback: ${ctx.businessContext.customerFeedback}`);
    }
    lines.push(`Impact: ${ctx.businessContext.impactLevel}`);
    if (ctx.businessContext.deadline) {
      lines.push(`Deadline: ${ctx.businessContext.deadline}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
