import { eq, and, isNull, asc } from "drizzle-orm";
import {
  workspace,
  project,
  persona,
  skill,
  workspaceSetting,
} from "@fennec/db";
import type { DB } from "../../lib/db";
import type { ContextFragment, PipelineConfig } from "@fennec/types";
import { DEFAULT_PIPELINE_CONFIG } from "@fennec/types";

// ─── Constants ──────────────────────────────────────────────────────────

const CHARS_PER_TOKEN = 4;

/** Well-known workspace setting keys that produce agent-visible context. */
const AGENT_INSTRUCTION_KEYS = [
  "agent_instructions",
  "coding_standards",
  "style_guide",
  "conventions",
] as const;

const TOOL_ALLOWLIST_KEY = "tool_allowlist";

// ─── Token helpers ──────────────────────────────────────────────────────

function estimateTokens(text: string): number {
  return Math.ceil(text.length / CHARS_PER_TOKEN);
}

// ─── Fragment builders ──────────────────────────────────────────────────

function buildWorkspaceIdentityFragment(ws: {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}): ContextFragment {
  const parts = [`Workspace: ${ws.name} (${ws.slug})`];
  if (ws.description) parts.push(ws.description);
  const content = parts.join("\n");

  return {
    id: `ws-identity-${ws.id}`,
    source: "workspace_identity",
    content,
    tokenCount: estimateTokens(content),
    relevanceScore: 0.9,
    metadata: {
      workspaceId: ws.id,
      type: "identity",
    },
  };
}

function buildProjectContextFragment(proj: {
  id: string;
  name: string;
  description: string | null;
}): ContextFragment {
  const parts = [`Project: ${proj.name}`];
  if (proj.description) parts.push(proj.description);
  const content = parts.join("\n");

  return {
    id: `project-ctx-${proj.id}`,
    source: "project_context",
    content,
    tokenCount: estimateTokens(content),
    relevanceScore: 0.85,
    metadata: {
      projectId: proj.id,
      type: "project_context",
    },
  };
}

function buildPersonaFragment(p: {
  id: string;
  name: string;
  role: string;
  instructions: string;
}): ContextFragment {
  const content = `## Persona: ${p.name}\nRole: ${p.role}\n\n${p.instructions}`;

  return {
    id: `persona-${p.id}`,
    source: "persona",
    content,
    tokenCount: estimateTokens(content),
    relevanceScore: 0.8,
    metadata: {
      personaId: p.id,
      type: "persona",
      personaName: p.name,
      personaRole: p.role,
    },
  };
}

function buildInstructionFragment(
  workspaceId: string,
  key: string,
  value: string,
): ContextFragment {
  const label = key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const content = `## ${label}\n\n${value}`;

  return {
    id: `ws-setting-${workspaceId}-${key}`,
    source: "workspace_identity",
    content,
    tokenCount: estimateTokens(content),
    relevanceScore: 0.7,
    metadata: {
      workspaceId,
      settingKey: key,
      type: "instruction",
    },
  };
}

function buildSkillFragments(
  skills: Array<{
    id: string;
    name: string;
    slug: string;
    type: string;
    content: string;
  }>,
): ContextFragment[] {
  if (skills.length === 0) return [];

  const grouped: Record<string, typeof skills> = {};
  for (const s of skills) {
    (grouped[s.type] ??= []).push(s);
  }

  const fragments: ContextFragment[] = [];

  for (const [type, items] of Object.entries(grouped)) {
    const label = type.charAt(0).toUpperCase() + type.slice(1) + "s";
    const body = items.map((s) => `### ${s.name}\n${s.content}`).join("\n\n");
    const content = `## ${label}\n\n${body}`;

    fragments.push({
      id: `skills-${type}-${items[0].id}`,
      source: "skills",
      content,
      tokenCount: estimateTokens(content),
      relevanceScore: 0.7,
      metadata: {
        type: "skills",
        skillType: type,
        count: items.length,
      },
    });
  }

  return fragments;
}

function buildToolAllowlistFragment(
  workspaceId: string,
  allowlist: unknown,
): ContextFragment | null {
  if (!allowlist || (Array.isArray(allowlist) && allowlist.length === 0)) {
    return null;
  }

  let content: string;
  if (Array.isArray(allowlist)) {
    content =
      "## Allowed Tools\n\nYou may only use the following tools:\n" +
      allowlist.map((t: string) => `- ${t}`).join("\n");
  } else if (typeof allowlist === "object") {
    content = "## Tool Configuration\n\n" + JSON.stringify(allowlist, null, 2);
  } else {
    return null;
  }

  return {
    id: `ws-tools-${workspaceId}`,
    source: "workspace_identity",
    content,
    tokenCount: estimateTokens(content),
    relevanceScore: 0.75,
    metadata: {
      workspaceId,
      type: "tool_allowlist",
    },
  };
}

// ─── Main injector ──────────────────────────────────────────────────────

export interface InjectWorkspaceSettingsOptions {
  workspaceId: string;
  projectId?: string | null;
  personaId?: string | null;
  tokenBudget: number;
  config?: Partial<PipelineConfig>;
}

/**
 * Inject workspace-level settings, persona, skills, and tool allowlists
 * into ContextFragment[] for the context compilation pipeline.
 */
export async function injectWorkspaceSettings(
  db: DB,
  options: InjectWorkspaceSettingsOptions,
): Promise<ContextFragment[]> {
  const { workspaceId, projectId, personaId, tokenBudget } = options;

  // 1. Load workspace identity
  const [ws] = await db
    .select()
    .from(workspace)
    .where(eq(workspace.id, workspaceId))
    .limit(1);

  if (!ws) return [];

  const allFragments: ContextFragment[] = [];

  // 2. Workspace identity fragment
  allFragments.push(buildWorkspaceIdentityFragment(ws));

  // 3. Project context (if provided)
  if (projectId) {
    const [proj] = await db
      .select()
      .from(project)
      .where(
        and(eq(project.id, projectId), eq(project.workspaceId, workspaceId)),
      )
      .limit(1);

    if (proj) {
      allFragments.push(buildProjectContextFragment(proj));
    }
  }

  // 4. Persona (explicit ID or workspace default)
  const resolvedPersona = personaId
    ? await resolvePersonaById(db, personaId)
    : await resolveDefaultPersona(db, workspaceId);

  if (resolvedPersona) {
    allFragments.push(buildPersonaFragment(resolvedPersona));
  }

  // 5. Load workspace settings (agent instructions, coding standards, etc.)
  const settings = await db
    .select()
    .from(workspaceSetting)
    .where(eq(workspaceSetting.workspaceId, workspaceId));

  const settingsMap = new Map<string, unknown>();
  for (const s of settings) {
    settingsMap.set(s.key, s.value);
  }

  for (const key of AGENT_INSTRUCTION_KEYS) {
    const value = settingsMap.get(key);
    if (value && typeof value === "string" && value.trim().length > 0) {
      allFragments.push(buildInstructionFragment(workspaceId, key, value));
    }
  }

  // 6. Tool allowlist
  const toolAllowlist = settingsMap.get(TOOL_ALLOWLIST_KEY);
  const toolFragment = buildToolAllowlistFragment(workspaceId, toolAllowlist);
  if (toolFragment) {
    allFragments.push(toolFragment);
  }

  // 7. Skills (workspace-level + project-level overrides)
  const resolvedSkills = await resolveSkills(db, workspaceId, projectId);
  allFragments.push(...buildSkillFragments(resolvedSkills));

  // 8. Enforce token budget — fragments are already sorted by relevance
  //    (highest relevanceScore first), so drop from the end
  allFragments.sort((a, b) => b.relevanceScore - a.relevanceScore);

  let usedTokens = 0;
  const selected: ContextFragment[] = [];

  for (const fragment of allFragments) {
    if (usedTokens + fragment.tokenCount <= tokenBudget) {
      usedTokens += fragment.tokenCount;
      selected.push(fragment);
    }
  }

  return selected;
}

// ─── DB Resolvers ───────────────────────────────────────────────────────

async function resolvePersonaById(db: DB, personaId: string) {
  const [row] = await db
    .select()
    .from(persona)
    .where(eq(persona.id, personaId))
    .limit(1);
  return row ?? null;
}

async function resolveDefaultPersona(db: DB, workspaceId: string) {
  const [row] = await db
    .select()
    .from(persona)
    .where(
      and(eq(persona.workspaceId, workspaceId), eq(persona.isDefault, true)),
    )
    .limit(1);
  return row ?? null;
}

async function resolveSkills(
  db: DB,
  workspaceId: string,
  projectId?: string | null,
) {
  // Workspace-level skills (no projectId)
  const workspaceSkills = await db
    .select()
    .from(skill)
    .where(
      and(
        eq(skill.workspaceId, workspaceId),
        eq(skill.isActive, true),
        isNull(skill.projectId),
      ),
    )
    .orderBy(asc(skill.sortOrder));

  let projectSkills: typeof workspaceSkills = [];
  if (projectId) {
    projectSkills = await db
      .select()
      .from(skill)
      .where(
        and(
          eq(skill.workspaceId, workspaceId),
          eq(skill.projectId, projectId),
          eq(skill.isActive, true),
        ),
      )
      .orderBy(asc(skill.sortOrder));
  }

  // Project skills override workspace skills with the same slug
  const slugMap = new Map<
    string,
    { id: string; name: string; slug: string; type: string; content: string }
  >();
  for (const s of workspaceSkills) {
    slugMap.set(s.slug, {
      id: s.id,
      name: s.name,
      slug: s.slug,
      type: s.type,
      content: s.content,
    });
  }
  for (const s of projectSkills) {
    slugMap.set(s.slug, {
      id: s.id,
      name: s.name,
      slug: s.slug,
      type: s.type,
      content: s.content,
    });
  }

  return Array.from(slugMap.values());
}
