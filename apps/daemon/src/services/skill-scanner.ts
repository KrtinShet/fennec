/**
 * SkillScanner — discovers SKILL.md files from the filesystem.
 *
 * Scans two locations:
 *  1. Project-level: `<projectPath>/.fennec/skills/<name>/SKILL.md`
 *  2. Global-level:  `~/.fennec/skills/<name>/SKILL.md`
 *
 * Handles missing directories gracefully (returns empty arrays).
 */

import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { homedir } from "node:os";
import { SkillService, type ParsedSkill } from "./skill-service.js";

// ── Types ──────────────────────────────────────────────

export interface DiscoveredSkill {
  skill: ParsedSkill;
  source: "project" | "global";
  filePath: string;
}

// ── Scanner ────────────────────────────────────────────

export class SkillScanner {
  private skillService: SkillService;

  constructor(skillService?: SkillService) {
    this.skillService = skillService ?? new SkillService();
  }

  /**
   * Scan project-level skills at `<projectPath>/.fennec/skills/<name>/SKILL.md`.
   */
  async scanProject(projectPath: string): Promise<DiscoveredSkill[]> {
    const skillsDir = join(projectPath, ".fennec", "skills");
    return this.scanDirectory(skillsDir, "project");
  }

  /**
   * Scan global skills at `~/.fennec/skills/<name>/SKILL.md`.
   */
  async scanGlobal(): Promise<DiscoveredSkill[]> {
    const skillsDir = join(homedir(), ".fennec", "skills");
    return this.scanDirectory(skillsDir, "global");
  }

  /**
   * Scan both project-level and global skills.
   * Project-level skills take priority (listed first).
   */
  async scanAll(projectPath: string): Promise<DiscoveredSkill[]> {
    const [projectSkills, globalSkills] = await Promise.all([
      this.scanProject(projectPath),
      this.scanGlobal(),
    ]);
    return [...projectSkills, ...globalSkills];
  }

  // ── Internal ───────────────────────────────────────────

  private async scanDirectory(
    skillsDir: string,
    source: "project" | "global",
  ): Promise<DiscoveredSkill[]> {
    let entries: string[];
    try {
      entries = await readdir(skillsDir);
    } catch {
      // Directory doesn't exist or isn't readable — that's fine
      return [];
    }

    const results: DiscoveredSkill[] = [];

    for (const entry of entries) {
      const skillFilePath = join(skillsDir, entry, "SKILL.md");
      try {
        const raw = await readFile(skillFilePath, "utf-8");
        const skill = this.skillService.parseSkillFile(raw);

        // If the skill file didn't have a name in frontmatter, use the directory name
        if (!skill.name) {
          skill.name = entry;
        }

        const validation = this.skillService.validateSkill(skill);
        if (validation.valid) {
          results.push({ skill, source, filePath: skillFilePath });
        }
      } catch {
        // File doesn't exist or can't be read — skip
      }
    }

    return results;
  }
}
