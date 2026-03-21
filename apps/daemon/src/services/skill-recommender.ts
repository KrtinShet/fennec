/**
 * SkillRecommender — uses learned skills to improve agent context.
 *
 * Recommends relevant skills for new tasks based on description similarity
 * and extracts new skill patterns from completed replay sessions.
 */

import type { ReplayStore } from "../stores/replay-store.js";

// ── Types ──────────────────────────────────────────────

export interface SkillRecord {
  id: string;
  name: string;
  pattern: string;
  effectiveness: number;
  autoInvocable: boolean;
  tags?: string[] | null;
  description?: string | null;
}

export interface SkillRecommendation {
  skillId: string;
  skillName: string;
  relevance: number;
  reason: string;
}

export interface ExtractedPattern {
  pattern: string;
  description: string;
  confidence: number;
}

export interface SkillRecommenderDeps {
  skillStore: {
    list(
      filter?: unknown,
    ): Promise<SkillRecord[]>;
  };
  replayStore: ReplayStore;
}

// ── Keyword extraction helpers ─────────────────────────

/**
 * Tokenize a string into normalized keywords, removing stop words.
 */
function extractKeywords(text: string): string[] {
  const stopWords = new Set([
    "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
    "have", "has", "had", "do", "does", "did", "will", "would", "could",
    "should", "may", "might", "shall", "can", "to", "of", "in", "for",
    "on", "with", "at", "by", "from", "as", "into", "through", "during",
    "before", "after", "above", "below", "between", "and", "but", "or",
    "not", "no", "nor", "so", "yet", "both", "either", "neither", "each",
    "every", "all", "any", "few", "more", "most", "other", "some", "such",
    "than", "too", "very", "just", "about", "up", "out", "if", "then",
    "that", "this", "these", "those", "it", "its", "i", "we", "they",
    "me", "us", "them", "my", "our", "their", "your", "he", "she",
  ]);

  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !stopWords.has(w));
}

/**
 * Compute keyword overlap score between two texts (Jaccard-like).
 */
function keywordSimilarity(text1: string, text2: string): number {
  const keywords1 = new Set(extractKeywords(text1));
  const keywords2 = new Set(extractKeywords(text2));

  if (keywords1.size === 0 || keywords2.size === 0) return 0;

  let intersection = 0;
  for (const kw of keywords1) {
    if (keywords2.has(kw)) intersection++;
  }

  const union = new Set([...keywords1, ...keywords2]).size;
  return union > 0 ? intersection / union : 0;
}

// ── Factory ─────────────────────────────────────────────

export function createSkillRecommender(deps: SkillRecommenderDeps) {
  /**
   * Recommend skills for a task based on description similarity.
   *
   * Compares the task description against each skill's name, pattern,
   * description, and tags to compute a relevance score. Returns skills
   * sorted by relevance, filtered to those above a minimum threshold.
   */
  async function recommend(
    taskDescription: string,
    projectId?: string,
  ): Promise<SkillRecommendation[]> {
    const allSkills = await deps.skillStore.list(
      projectId ? { projectId } : undefined,
    );

    const recommendations: SkillRecommendation[] = [];

    for (const skill of allSkills) {
      // Skip low-effectiveness skills
      if (skill.effectiveness < 0.3) continue;

      // Compute relevance from multiple signals
      const nameScore = keywordSimilarity(taskDescription, skill.name);
      const patternScore = keywordSimilarity(taskDescription, skill.pattern);
      const descriptionScore = skill.description
        ? keywordSimilarity(taskDescription, skill.description)
        : 0;
      const tagScore = skill.tags?.length
        ? keywordSimilarity(taskDescription, skill.tags.join(" "))
        : 0;

      // Weighted average
      const relevance =
        nameScore * 0.3 +
        patternScore * 0.3 +
        descriptionScore * 0.25 +
        tagScore * 0.15;

      // Boost by effectiveness
      const boostedRelevance = relevance * (0.5 + skill.effectiveness * 0.5);

      if (boostedRelevance >= 0.1) {
        // Determine reason
        let reason = "Keyword overlap with skill pattern";
        if (nameScore > patternScore && nameScore > descriptionScore) {
          reason = `Skill name "${skill.name}" matches task keywords`;
        } else if (descriptionScore > patternScore) {
          reason = "Skill description is similar to the task";
        } else if (tagScore > 0.3) {
          reason = `Skill tags match: ${skill.tags?.join(", ") ?? ""}`;
        }

        recommendations.push({
          skillId: skill.id,
          skillName: skill.name,
          relevance: Math.round(boostedRelevance * 1000) / 1000,
          reason,
        });
      }
    }

    // Sort by relevance descending
    recommendations.sort((a, b) => b.relevance - a.relevance);

    // Return top 5
    return recommendations.slice(0, 5);
  }

  /**
   * Extract new skill patterns from a completed replay session.
   *
   * Analyzes the tool calls and outcomes from a replay to identify
   * repeatable patterns that could be turned into skills.
   */
  async function extractFromReplay(
    sessionId: string,
  ): Promise<ExtractedPattern[]> {
    const replay = await deps.replayStore.get(sessionId);
    if (!replay) return [];

    // Only extract from successful sessions
    if (replay.outcome !== "success") return [];

    // Need at least 2 tool calls to identify a pattern
    if (replay.toolCalls.length < 2) return [];

    const patterns: ExtractedPattern[] = [];

    // Pattern 1: Identify repeated tool sequences
    const toolSequence = replay.toolCalls.map((tc) => tc.toolName);
    const toolCounts = new Map<string, number>();
    for (const tool of toolSequence) {
      toolCounts.set(tool, (toolCounts.get(tool) ?? 0) + 1);
    }

    // Find tools used multiple times (potential loop/pattern)
    const repeatedTools = Array.from(toolCounts.entries())
      .filter(([, count]) => count >= 2)
      .map(([tool]) => tool);

    if (repeatedTools.length > 0) {
      patterns.push({
        pattern: `Tool sequence: ${toolSequence.join(" -> ")}`,
        description: `Repeated use of tools: ${repeatedTools.join(", ")} in ${replay.agentType} session`,
        confidence: Math.min(0.9, 0.5 + repeatedTools.length * 0.1),
      });
    }

    // Pattern 2: Look for file type patterns in tool args
    const fileExtensions = new Set<string>();
    for (const tc of replay.toolCalls) {
      const argsStr = JSON.stringify(tc.args);
      const extMatches = argsStr.match(/\.[a-z]{1,6}/g);
      if (extMatches) {
        for (const ext of extMatches) {
          if (
            [".ts", ".js", ".tsx", ".jsx", ".py", ".go", ".rs", ".json", ".yaml", ".yml"].includes(ext)
          ) {
            fileExtensions.add(ext);
          }
        }
      }
    }

    if (fileExtensions.size > 0) {
      patterns.push({
        pattern: `File types: ${Array.from(fileExtensions).join(", ")}`,
        description: `Works with ${Array.from(fileExtensions).join(", ")} files`,
        confidence: 0.6,
      });
    }

    // Pattern 3: Extract learnings if available
    if (replay.learnings.length > 0) {
      patterns.push({
        pattern: `Learnings: ${replay.learnings.join("; ")}`,
        description: `Insights from ${replay.agentType} session: ${replay.learnings[0] ?? ""}`,
        confidence: 0.7,
      });
    }

    return patterns;
  }

  return { recommend, extractFromReplay };
}

export type SkillRecommender = ReturnType<typeof createSkillRecommender>;
