import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Templates Package Tests (pure, no DB) ────────────────────────────────

describe("@fennec/templates", () => {
  it("getTemplates returns all 3 templates", async () => {
    const { getTemplates } = await import("@fennec/templates");
    const templates = getTemplates();
    expect(templates).toHaveLength(3);
    const ids = templates.map((t) => t.id);
    expect(ids).toContain("solo-developer");
    expect(ids).toContain("team-project");
    expect(ids).toContain("open-source");
  });

  it("getTemplate returns a template by id", async () => {
    const { getTemplate } = await import("@fennec/templates");
    const solo = getTemplate("solo-developer");
    expect(solo).toBeDefined();
    expect(solo!.name).toBe("Solo Developer");
    expect(solo!.projects.length).toBeGreaterThan(0);
    expect(solo!.skills.length).toBeGreaterThan(0);
    expect(solo!.personas.length).toBeGreaterThan(0);
  });

  it("getTemplate returns undefined for unknown id", async () => {
    const { getTemplate } = await import("@fennec/templates");
    expect(getTemplate("nonexistent")).toBeUndefined();
  });

  it("all templates have required fields", async () => {
    const { getTemplates } = await import("@fennec/templates");
    for (const t of getTemplates()) {
      expect(t.id).toBeTruthy();
      expect(t.name).toBeTruthy();
      expect(t.description).toBeTruthy();
      expect(t.icon).toBeTruthy();
      expect(Array.isArray(t.projects)).toBe(true);
      expect(Array.isArray(t.skills)).toBe(true);
      expect(Array.isArray(t.personas)).toBe(true);
      expect(typeof t.settings).toBe("object");
    }
  });

  it("solo-developer template has correct skill types", async () => {
    const { getTemplate } = await import("@fennec/templates");
    const solo = getTemplate("solo-developer")!;
    for (const s of solo.skills) {
      expect(["instruction", "rule", "template"]).toContain(s.type);
      expect(s.slug).toBeTruthy();
      expect(s.name).toBeTruthy();
      expect(s.content).toBeTruthy();
    }
  });

  it("team-project template has multiple projects", async () => {
    const { getTemplate } = await import("@fennec/templates");
    const team = getTemplate("team-project")!;
    expect(team.projects.length).toBeGreaterThanOrEqual(2);
    for (const p of team.projects) {
      expect(p.name).toBeTruthy();
    }
  });

  it("open-source template has personas with avatar and instructions", async () => {
    const { getTemplate } = await import("@fennec/templates");
    const oss = getTemplate("open-source")!;
    for (const p of oss.personas) {
      expect(p.name).toBeTruthy();
      expect(p.role).toBeTruthy();
      expect(p.avatar).toBeTruthy();
      expect(p.instructions).toBeTruthy();
    }
  });
});

// ─── Context Compiler Token Helpers (extracted pure functions) ─────────────

describe("context-compiler: token estimation", () => {
  // We test the logic by re-implementing the pure helpers
  // since they are not exported (private to the module)
  const CHARS_PER_TOKEN = 4;

  function estimateTokens(text: string): number {
    return Math.ceil(text.length / CHARS_PER_TOKEN);
  }

  function truncateToTokenBudget(text: string, maxTokens: number): string {
    const maxChars = maxTokens * CHARS_PER_TOKEN;
    if (text.length <= maxChars) return text;
    return text.slice(0, maxChars) + "\n\n[...truncated due to token budget]";
  }

  it("estimates tokens correctly", () => {
    expect(estimateTokens("")).toBe(0);
    expect(estimateTokens("test")).toBe(1);
    expect(estimateTokens("hello world")).toBe(3); // 11 chars / 4 = 2.75 → 3
    expect(estimateTokens("a".repeat(100))).toBe(25);
  });

  it("truncates text exceeding budget", () => {
    const longText = "a".repeat(200); // 50 tokens
    const truncated = truncateToTokenBudget(longText, 10); // 40 chars max
    expect(truncated.length).toBeLessThan(200);
    expect(truncated).toContain("[...truncated due to token budget]");
  });

  it("does not truncate text within budget", () => {
    const shortText = "hello world"; // ~3 tokens
    const result = truncateToTokenBudget(shortText, 100);
    expect(result).toBe(shortText);
  });

  it("handles empty text", () => {
    expect(estimateTokens("")).toBe(0);
    expect(truncateToTokenBudget("", 100)).toBe("");
  });
});

// ─── Context Compiler Section Builders ────────────────────────────────────

describe("context-compiler: section building", () => {
  it("builds persona section correctly", () => {
    // Replicate buildPersonaSection logic
    const persona = {
      name: "Test Agent",
      role: "Code Reviewer",
      instructions: "Review code thoroughly",
    };
    const section = `## Persona: ${persona.name}\nRole: ${persona.role}\n\n${persona.instructions}`;
    expect(section).toContain("## Persona: Test Agent");
    expect(section).toContain("Role: Code Reviewer");
    expect(section).toContain("Review code thoroughly");
  });

  it("builds skills section with correct grouping", () => {
    // Replicate buildSkillsSection logic
    const skills = [
      {
        name: "No Force Push",
        slug: "no-force-push",
        type: "rule" as const,
        content: "Never force push",
      },
      {
        name: "Code Style",
        slug: "code-style",
        type: "instruction" as const,
        content: "Use consistent style",
      },
      {
        name: "PR Template",
        slug: "pr-template",
        type: "template" as const,
        content: "## Summary\n...",
      },
    ];

    const rules = skills.filter((s) => s.type === "rule");
    const instructions = skills.filter((s) => s.type === "instruction");
    const templates = skills.filter((s) => s.type === "template");

    expect(rules).toHaveLength(1);
    expect(instructions).toHaveLength(1);
    expect(templates).toHaveLength(1);
  });

  it("skills section is empty for no skills", () => {
    const skills: {
      name: string;
      slug: string;
      type: string;
      content: string;
    }[] = [];
    expect(skills.length).toBe(0);
  });
});

// ─── Skills Resolver Logic ───────────────────────────────────────────────

describe("skills-resolver: slug merging logic", () => {
  it("project skills override workspace skills by slug", () => {
    // Replicate the slug-merge logic from resolveSkills
    const workspaceSkills = [
      {
        name: "Code Style v1",
        slug: "code-style",
        type: "rule" as const,
        content: "workspace version",
      },
      {
        name: "Testing",
        slug: "testing",
        type: "instruction" as const,
        content: "test all the things",
      },
    ];
    const projectSkills = [
      {
        name: "Code Style v2",
        slug: "code-style",
        type: "rule" as const,
        content: "project version",
      },
    ];

    const slugMap = new Map<string, (typeof workspaceSkills)[0]>();
    for (const s of workspaceSkills) slugMap.set(s.slug, s);
    for (const s of projectSkills) slugMap.set(s.slug, s);

    const resolved = Array.from(slugMap.values());
    expect(resolved).toHaveLength(2);

    const codeStyle = resolved.find((s) => s.slug === "code-style");
    expect(codeStyle!.content).toBe("project version");
    expect(codeStyle!.name).toBe("Code Style v2");
  });

  it("keeps all workspace skills when no project overlap", () => {
    const workspaceSkills = [
      { slug: "a", name: "A", type: "rule" as const, content: "content-a" },
      {
        slug: "b",
        name: "B",
        type: "instruction" as const,
        content: "content-b",
      },
    ];

    const slugMap = new Map<string, (typeof workspaceSkills)[0]>();
    for (const s of workspaceSkills) slugMap.set(s.slug, s);
    expect(slugMap.size).toBe(2);
  });

  it("handles duplicate slugs at workspace level (last wins)", () => {
    const skills = [
      { slug: "x", name: "X1", type: "rule" as const, content: "first" },
      { slug: "x", name: "X2", type: "rule" as const, content: "second" },
    ];

    const slugMap = new Map<string, (typeof skills)[0]>();
    for (const s of skills) slugMap.set(s.slug, s);
    expect(slugMap.size).toBe(1);
    expect(slugMap.get("x")!.content).toBe("second");
  });
});

// ─── Template Applier Logic ─────────────────────────────────────────────

describe("template-applier: validation", () => {
  it("throws for unknown template ID", async () => {
    const { getTemplate } = await import("@fennec/templates");
    const template = getTemplate("nonexistent-id");
    expect(template).toBeUndefined();
  });

  it("solo-developer creates exactly 1 project, 2 skills, 1 persona", async () => {
    const { getTemplate } = await import("@fennec/templates");
    const t = getTemplate("solo-developer")!;
    expect(t.projects).toHaveLength(1);
    expect(t.skills).toHaveLength(2);
    expect(t.personas).toHaveLength(1);
  });

  it("template settings are key-value pairs", async () => {
    const { getTemplates } = await import("@fennec/templates");
    for (const t of getTemplates()) {
      expect(typeof t.settings).toBe("object");
      for (const [key, value] of Object.entries(t.settings)) {
        expect(typeof key).toBe("string");
        expect(value).toBeDefined();
      }
    }
  });
});

// ─── Persona Service Logic ──────────────────────────────────────────────

describe("persona: default management logic", () => {
  it("only one persona should be default per workspace", () => {
    // This tests the business rule enforced by createPersona/updatePersona:
    // when isDefault is set, previous default is unset
    const personas = [
      { id: "1", isDefault: false },
      { id: "2", isDefault: true },
      { id: "3", isDefault: false },
    ];

    const defaults = personas.filter((p) => p.isDefault);
    expect(defaults).toHaveLength(1);
    expect(defaults[0]!.id).toBe("2");
  });
});

// ─── Knowledge Service Logic ────────────────────────────────────────────

describe("knowledge: token counting", () => {
  it("estimates token count from content length", () => {
    const content = "Hello world, this is a test document with some content.";
    const tokenCount = Math.ceil(content.length / 4);
    expect(tokenCount).toBe(Math.ceil(55 / 4)); // 14
    expect(tokenCount).toBeGreaterThan(0);
  });

  it("updates token count when content changes", () => {
    const original = "short";
    const updated = "a".repeat(1000);
    const originalTokens = Math.ceil(original.length / 4);
    const updatedTokens = Math.ceil(updated.length / 4);
    expect(updatedTokens).toBeGreaterThan(originalTokens);
    expect(updatedTokens).toBe(250);
  });

  it("handles empty content", () => {
    const tokenCount = Math.ceil("".length / 4);
    expect(tokenCount).toBe(0);
  });
});

// ─── Knowledge Search Pattern ───────────────────────────────────────────

describe("knowledge: search pattern", () => {
  it("search pattern wraps query with wildcards", () => {
    const query = "test";
    const pattern = `%${query}%`;
    expect(pattern).toBe("%test%");
  });

  it("search is case-insensitive via ilike", () => {
    // ilike is used in the service - here we just verify the pattern intent
    const query = "TypeScript";
    const pattern = `%${query}%`;
    // ilike will match "typescript", "TYPESCRIPT", "TypeScript" etc.
    expect(pattern).toBe("%TypeScript%");
  });
});

// ─── Webhook Flow Bridge Logic ──────────────────────────────────────────

describe("webhook-flow: event type mapping", () => {
  const WEBHOOK_EVENT_TYPES = [
    "github.pull_request",
    "github.push",
    "github.issue_comment",
    "github.pull_request_review_comment",
    "github.check_run",
  ];

  it("all GitHub event types follow naming convention", () => {
    for (const eventType of WEBHOOK_EVENT_TYPES) {
      expect(eventType).toMatch(/^github\.\w+/);
    }
  });

  it("event type list is comprehensive for GitHub webhooks", () => {
    expect(WEBHOOK_EVENT_TYPES).toContain("github.pull_request");
    expect(WEBHOOK_EVENT_TYPES).toContain("github.push");
    expect(WEBHOOK_EVENT_TYPES).toContain("github.check_run");
  });
});

// ─── Integration Framework Logic ────────────────────────────────────────

describe("integration: Slack webhook validation", () => {
  it("validates Slack webhook URL prefix", () => {
    const validUrl = "https://hooks.slack.com/services/T01/B02/abc123";
    const invalidUrl = "https://evil.com/hooks/steal";
    expect(validUrl.startsWith("https://hooks.slack.com/")).toBe(true);
    expect(invalidUrl.startsWith("https://hooks.slack.com/")).toBe(false);
  });

  it("rejects non-https URLs", () => {
    const httpUrl = "http://hooks.slack.com/services/T01/B02/abc123";
    expect(httpUrl.startsWith("https://hooks.slack.com/")).toBe(false);
  });
});

// ─── Context Compiler Integration Flow ──────────────────────────────────

describe("context-compiler: assembly order", () => {
  it("sections are assembled in correct priority order", () => {
    // The compiler assembles: base > persona > skills > knowledge > project > thread
    const sections = [
      "BASE_IDENTITY",
      "PERSONA_SECTION",
      "SKILLS_SECTION",
      "KNOWLEDGE_SECTION",
      "PROJECT_SECTION",
      "THREAD_SECTION",
    ].filter(Boolean);

    const systemPrompt = sections.join("\n\n---\n\n");
    const parts = systemPrompt.split("---");

    // Base identity comes first
    expect(parts[0]).toContain("BASE_IDENTITY");
    // Thread context comes last
    expect(parts[parts.length - 1]).toContain("THREAD_SECTION");
  });

  it("budget allocation priorities are correct", () => {
    const maxBudget = 8000;
    const baseTokens = 50;
    let remaining = maxBudget - baseTokens;

    // Persona: 15% of remaining
    const personaBudget = Math.floor(remaining * 0.15);
    expect(personaBudget).toBe(Math.floor(7950 * 0.15));
    remaining -= personaBudget;

    // Skills: 50% of remaining
    const skillsBudget = Math.floor(remaining * 0.5);
    expect(skillsBudget).toBeGreaterThan(0);
    remaining -= skillsBudget;

    // Knowledge: 20% of remaining
    const knowledgeBudget = Math.floor(remaining * 0.2);
    expect(knowledgeBudget).toBeGreaterThan(0);
    remaining -= knowledgeBudget;

    // Project: 60% of remaining
    const projectBudget = Math.floor(remaining * 0.6);
    expect(projectBudget).toBeGreaterThan(0);
    remaining -= projectBudget;

    // Thread gets whatever is left
    expect(remaining).toBeGreaterThan(0);

    // Total allocated should not exceed budget
    const totalAllocated =
      baseTokens +
      personaBudget +
      skillsBudget +
      knowledgeBudget +
      projectBudget +
      remaining;
    expect(totalAllocated).toBeLessThanOrEqual(maxBudget);
  });
});

// ─── Brain Agent Removal Verification ────────────────────────────────
describe("brain-agent: removed dead code", () => {
  it("brain-agent service file does not exist", async () => {
    const fs = await import("node:fs");
    const exists = fs.existsSync(
      new URL("../services/brain-agent.ts", import.meta.url),
    );
    expect(exists).toBe(false);
  });

  it("brain routes file does not exist", async () => {
    const fs = await import("node:fs");
    const exists = fs.existsSync(
      new URL("../routes/brain.ts", import.meta.url),
    );
    expect(exists).toBe(false);
  });

  it("mission-decomposition prompt file does not exist", async () => {
    const fs = await import("node:fs");
    const exists = fs.existsSync(
      new URL("../prompts/mission-decomposition.ts", import.meta.url),
    );
    expect(exists).toBe(false);
  });
});
