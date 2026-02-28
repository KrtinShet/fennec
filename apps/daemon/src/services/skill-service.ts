/**
 * SkillService — parses and validates SKILL.md files.
 *
 * Skill files use YAML frontmatter (between `---` delimiters) followed by
 * a markdown body. The frontmatter declares metadata (name, tags, scope, etc.)
 * and the body contains the actual skill instructions.
 */

import { parse as parseYaml } from "yaml";

// ── Types ──────────────────────────────────────────────

export interface ParsedSkill {
  name: string;
  description?: string;
  tags: string[];
  scope: "workflow" | "expertise" | "hybrid";
  autoInvocable: boolean;
  userInvocable: boolean;
  fileConstraints: string[];
  verificationCommands: string[];
  composedWith: string[];
  content: string; // full markdown body after frontmatter
}

const VALID_SCOPES = new Set(["workflow", "expertise", "hybrid"]);

// ── Service ────────────────────────────────────────────

export class SkillService {
  /**
   * Parse a raw SKILL.md file string into a ParsedSkill.
   * Expects YAML frontmatter between `---` delimiters.
   */
  parseSkillFile(raw: string): ParsedSkill {
    const { frontmatter, body } = splitFrontmatter(raw);
    const meta = frontmatter ? parseYaml(frontmatter) as Record<string, unknown> : {};

    return {
      name: String(meta["name"] ?? ""),
      description: meta["description"] != null ? String(meta["description"]) : undefined,
      tags: toStringArray(meta["tags"]),
      scope: toScope(meta["scope"]),
      autoInvocable: toBool(meta["autoInvocable"] ?? meta["auto_invocable"], true),
      userInvocable: toBool(meta["userInvocable"] ?? meta["user_invocable"], true),
      fileConstraints: toStringArray(meta["fileConstraints"] ?? meta["file_constraints"]),
      verificationCommands: toStringArray(meta["verificationCommands"] ?? meta["verification_commands"]),
      composedWith: toStringArray(meta["composedWith"] ?? meta["composed_with"]),
      content: body.trim(),
    };
  }

  /**
   * Validate a parsed skill. Returns errors if the skill is invalid.
   */
  validateSkill(skill: ParsedSkill): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!skill.name || skill.name.trim().length === 0) {
      errors.push("name is required");
    }

    if (!VALID_SCOPES.has(skill.scope)) {
      errors.push(`scope must be one of: workflow, expertise, hybrid (got "${skill.scope}")`);
    }

    if (!Array.isArray(skill.tags)) {
      errors.push("tags must be an array");
    }

    if (!Array.isArray(skill.fileConstraints)) {
      errors.push("fileConstraints must be an array");
    }

    if (!Array.isArray(skill.verificationCommands)) {
      errors.push("verificationCommands must be an array");
    }

    if (!Array.isArray(skill.composedWith)) {
      errors.push("composedWith must be an array");
    }

    return { valid: errors.length === 0, errors };
  }
}

// ── Helpers ────────────────────────────────────────────

function splitFrontmatter(raw: string): { frontmatter: string | null; body: string } {
  const trimmed = raw.trimStart();
  if (!trimmed.startsWith("---")) {
    return { frontmatter: null, body: raw };
  }

  // Find the closing ---
  const endIdx = trimmed.indexOf("---", 3);
  if (endIdx === -1) {
    return { frontmatter: null, body: raw };
  }

  const frontmatter = trimmed.slice(3, endIdx).trim();
  const body = trimmed.slice(endIdx + 3);

  return { frontmatter, body };
}

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map(String);
  }
  return [];
}

function toScope(value: unknown): "workflow" | "expertise" | "hybrid" {
  const s = String(value ?? "hybrid");
  if (VALID_SCOPES.has(s)) {
    return s as "workflow" | "expertise" | "hybrid";
  }
  return "hybrid";
}

function toBool(value: unknown, defaultValue: boolean): boolean {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return defaultValue;
}
