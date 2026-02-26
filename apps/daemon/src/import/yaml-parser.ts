/**
 * Parses YAML task files into structured task objects.
 *
 * Expected format:
 *   tasks:
 *     - id: auth-oauth
 *       title: Set up OAuth
 *       priority: high
 *       deps: [database-setup]
 *       description: Implement OAuth2 with Google and GitHub providers
 *       criteria:
 *         - Google OAuth works
 *         - GitHub OAuth works
 */

import YAML from "yaml";
import type { ParsedTask } from "./markdown-parser.js";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

interface YamlTaskEntry {
  id?: string;
  title?: string;
  priority?: string;
  deps?: string[];
  description?: string;
  criteria?: string[];
}

interface YamlTaskFile {
  tasks?: YamlTaskEntry[];
}

export function parseYamlTasks(content: string): ParsedTask[] {
  let parsed: YamlTaskFile;
  try {
    parsed = YAML.parse(content) as YamlTaskFile;
  } catch {
    return [];
  }

  if (!parsed || !Array.isArray(parsed.tasks)) {
    return [];
  }

  return parsed.tasks
    .filter((entry): entry is YamlTaskEntry & { title: string } =>
      typeof entry.title === "string" && entry.title.trim().length > 0,
    )
    .map((entry) => {
      const title = entry.title.trim();
      const priority = entry.priority?.toLowerCase();
      const validPriority =
        priority === "low" || priority === "medium" || priority === "high"
          ? priority
          : "medium";

      return {
        id: entry.id ?? slugify(title),
        title,
        priority: validPriority,
        deps: (entry.deps ?? []).map((d) => slugify(String(d))),
        description: entry.description?.trim() ?? null,
        acceptanceCriteria: entry.criteria
          ? entry.criteria.map((c) => `- ${c}`).join("\n")
          : null,
      };
    });
}
