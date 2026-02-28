/**
 * SkillRegistry — merges filesystem-discovered skills with DB-persisted skills.
 *
 * Provides lookup by name/tags, simple relevance-based matching for tasks,
 * and filesystem-to-DB syncing.
 *
 * Priority order: project-level > global, DB > filesystem.
 */

import type { Skill, NewSkill } from "@fennec/db";
import type { DrizzleSkillStore } from "../stores/skill-store.js";
import type { SkillScanner } from "./skill-scanner.js";

// ── Registry ───────────────────────────────────────────

export class SkillRegistry {
  constructor(
    private store: DrizzleSkillStore,
    private scanner: SkillScanner,
  ) {}

  /**
   * List all skills, optionally filtered by projectId.
   */
  async getAll(projectId?: string): Promise<Skill[]> {
    return this.store.list(projectId ? { projectId } : undefined);
  }

  /**
   * Look up a skill by exact name, optionally scoped to a project.
   */
  async getByName(
    name: string,
    projectId?: string,
  ): Promise<Skill | null> {
    // Try project-scoped first
    if (projectId) {
      const projectSkill = await this.store.getByName(name, projectId);
      if (projectSkill) return projectSkill;
    }

    // Fall back to global (projectId = null)
    return this.store.getByName(name, null);
  }

  /**
   * Find skills that match any of the given tags.
   */
  async getByTags(
    tags: string[],
    projectId?: string,
  ): Promise<Skill[]> {
    return this.store.list({
      projectId,
      tags,
    });
  }

  /**
   * Match skills relevant to a task description.
   *
   * Simple relevance scoring:
   *  - Tag overlap with words in the task description
   *  - Keyword presence: skill name/description words in the task description
   *
   * Returns up to 5 matches sorted by relevance score (descending).
   */
  async matchForTask(
    taskDescription: string,
    projectId?: string,
  ): Promise<Skill[]> {
    const allSkills = await this.store.list(
      projectId ? { projectId } : undefined,
    );

    const descLower = taskDescription.toLowerCase();
    const descWords = new Set(
      descLower.split(/\W+/).filter((w) => w.length > 2),
    );

    const scored: Array<{ skill: Skill; score: number }> = [];

    for (const skill of allSkills) {
      let score = 0;

      // Tag overlap — each matching tag adds 3 points
      const tags = skill.tags ?? [];
      for (const tag of tags) {
        if (descWords.has(tag.toLowerCase()) || descLower.includes(tag.toLowerCase())) {
          score += 3;
        }
      }

      // Name match — skill name words appearing in description add 2 points each
      const nameWords = skill.name.toLowerCase().split(/\W+/).filter((w) => w.length > 2);
      for (const word of nameWords) {
        if (descWords.has(word) || descLower.includes(word)) {
          score += 2;
        }
      }

      // Description match — skill description words appearing in task add 1 point each
      if (skill.description) {
        const descSkillWords = skill.description
          .toLowerCase()
          .split(/\W+/)
          .filter((w) => w.length > 3);
        for (const word of descSkillWords) {
          if (descWords.has(word) || descLower.includes(word)) {
            score += 1;
          }
        }
      }

      if (score > 0) {
        scored.push({ skill, score });
      }
    }

    // Sort by score descending, take top 5
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 5).map((s) => s.skill);
  }

  /**
   * Sync skills from the filesystem into the DB.
   *
   * Scans both project-level and global skill directories.
   * Creates new skills if they don't exist, updates existing ones.
   * Returns the number of skills synced (created or updated).
   */
  async syncFromFilesystem(
    projectId: string,
    projectPath: string,
  ): Promise<number> {
    const discovered = await this.scanner.scanAll(projectPath);
    let synced = 0;

    for (const entry of discovered) {
      const { skill, source, filePath } = entry;

      // For project-level skills, scope to the project.
      // For global skills, store with projectId = null.
      const targetProjectId = source === "project" ? projectId : null;

      const existing = await this.store.getByName(
        skill.name,
        targetProjectId,
      );

      const data: NewSkill = {
        projectId: targetProjectId,
        name: skill.name,
        description: skill.description ?? null,
        tags: skill.tags,
        content: skill.content,
        scope: skill.scope,
        autoInvocable: skill.autoInvocable,
        userInvocable: skill.userInvocable,
        fileConstraints: skill.fileConstraints,
        verificationCommands: skill.verificationCommands,
        composedWith: skill.composedWith,
        source: filePath,
      };

      if (existing) {
        await this.store.update(existing.id, data);
      } else {
        await this.store.create(data);
      }

      synced++;
    }

    return synced;
  }
}
