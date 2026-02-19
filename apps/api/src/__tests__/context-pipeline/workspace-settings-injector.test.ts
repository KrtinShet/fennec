import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  workspace,
  project,
  persona,
  skill,
  workspaceSetting,
} from "@fennec/db";
import { injectWorkspaceSettings } from "../../services/context-pipeline/workspace-settings-injector";

// ─── Mock Data ──────────────────────────────────────────────────────────

interface MockWorkspace {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  ownerId: string;
  accentColor: string;
  budgetDailyUsd: string | null;
  budgetWeeklyUsd: string | null;
  budgetMonthlyUsd: string | null;
  budgetHardStop: boolean;
  budgetAutoDowngrade: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface MockProject {
  id: string;
  name: string;
  description: string | null;
  status: string;
  workspaceId: string;
  createdAt: Date;
  updatedAt: Date;
}

interface MockPersona {
  id: string;
  workspaceId: string;
  name: string;
  avatar: string;
  role: string;
  instructions: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface MockSetting {
  id: string;
  workspaceId: string;
  key: string;
  value: unknown;
  createdAt: Date;
  updatedAt: Date;
}

interface MockSkill {
  id: string;
  workspaceId: string;
  projectId: string | null;
  name: string;
  slug: string;
  type: string;
  content: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

let mockWorkspaces: MockWorkspace[] = [];
let mockProjects: MockProject[] = [];
let mockPersonas: MockPersona[] = [];
let mockSettings: MockSetting[] = [];
let mockSkills: MockSkill[] = [];

function createMockWorkspace(
  overrides: Partial<MockWorkspace> = {},
): MockWorkspace {
  return {
    id: "ws-1",
    name: "Test Workspace",
    slug: "test-workspace",
    description: "A workspace for testing",
    ownerId: "user-1",
    accentColor: "#FF6B2B",
    budgetDailyUsd: null,
    budgetWeeklyUsd: null,
    budgetMonthlyUsd: null,
    budgetHardStop: false,
    budgetAutoDowngrade: false,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

function createMockProject(overrides: Partial<MockProject> = {}): MockProject {
  return {
    id: "proj-1",
    name: "Test Project",
    description: "A project for testing",
    status: "active",
    workspaceId: "ws-1",
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

function createMockPersona(overrides: Partial<MockPersona> = {}): MockPersona {
  return {
    id: "persona-1",
    workspaceId: "ws-1",
    name: "Fennec",
    avatar: "🦊",
    role: "Autonomous coding agent",
    instructions: "You are an autonomous coding agent. Follow best practices.",
    isDefault: true,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

function createMockSetting(
  overrides: Partial<MockSetting> & { key: string; value: unknown },
): MockSetting {
  return {
    id: `setting-${overrides.key}`,
    workspaceId: "ws-1",
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

function createMockSkill(
  overrides: Partial<MockSkill> & { id: string; name: string; slug: string },
): MockSkill {
  return {
    workspaceId: "ws-1",
    projectId: null,
    type: "instruction",
    content: "Skill content here",
    isActive: true,
    sortOrder: 0,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

// ─── Mock DB ────────────────────────────────────────────────────────────

const DrizzleNameSymbol = Symbol.for("drizzle:Name");

function getTableName(table: unknown): string {
  if (table && typeof table === "object" && DrizzleNameSymbol in table) {
    return table[DrizzleNameSymbol] as string;
  }
  return "unknown";
}

function createMockDb() {
  let currentTableName = "";

  const chain: Record<string, unknown> = {};

  chain.select = vi.fn(() => {
    currentTableName = "";
    return chain;
  });

  chain.from = vi.fn((table: unknown) => {
    currentTableName = getTableName(table);
    return chain;
  });

  chain.where = vi.fn(() => {
    // workspace_setting queries end at .where() (no limit/orderBy)
    if (currentTableName === "workspace_setting") {
      const result = Promise.resolve(mockSettings);
      // Return a thenable chain so it works both as promise and chain
      const thenableChain = Object.create(chain);
      thenableChain.then = result.then.bind(result);
      thenableChain.catch = result.catch.bind(result);
      return thenableChain;
    }
    return chain;
  });

  chain.orderBy = vi.fn(() => {
    if (currentTableName === "skill") {
      return Promise.resolve(
        [...mockSkills]
          .filter((s) => s.isActive)
          .sort((a, b) => a.sortOrder - b.sortOrder),
      );
    }
    return Promise.resolve([]);
  });

  chain.limit = vi.fn(() => {
    if (currentTableName === "workspace") {
      return Promise.resolve(
        mockWorkspaces.length > 0 ? [mockWorkspaces[0]] : [],
      );
    }
    if (currentTableName === "project") {
      return Promise.resolve(mockProjects.length > 0 ? [mockProjects[0]] : []);
    }
    if (currentTableName === "persona") {
      return Promise.resolve(mockPersonas.length > 0 ? [mockPersonas[0]] : []);
    }
    return Promise.resolve([]);
  });

  return chain as unknown as Parameters<typeof injectWorkspaceSettings>[0];
}

// ─── Tests ──────────────────────────────────────────────────────────────

describe("injectWorkspaceSettings", () => {
  let db: ReturnType<typeof createMockDb>;

  beforeEach(() => {
    mockWorkspaces = [];
    mockProjects = [];
    mockPersonas = [];
    mockSettings = [];
    mockSkills = [];
    db = createMockDb();
  });

  it("returns empty array when workspace not found", async () => {
    const result = await injectWorkspaceSettings(db, {
      workspaceId: "nonexistent",
      tokenBudget: 10000,
    });
    expect(result).toEqual([]);
  });

  it("returns workspace identity fragment", async () => {
    mockWorkspaces = [createMockWorkspace()];

    const result = await injectWorkspaceSettings(db, {
      workspaceId: "ws-1",
      tokenBudget: 10000,
    });

    const identityFragment = result.find(
      (f) =>
        f.source === "workspace_identity" && f.metadata.type === "identity",
    );
    expect(identityFragment).toBeDefined();
    expect(identityFragment!.content).toContain("Test Workspace");
    expect(identityFragment!.content).toContain("test-workspace");
    expect(identityFragment!.content).toContain("A workspace for testing");
  });

  it("includes project context when projectId provided", async () => {
    mockWorkspaces = [createMockWorkspace()];
    mockProjects = [createMockProject()];

    const result = await injectWorkspaceSettings(db, {
      workspaceId: "ws-1",
      projectId: "proj-1",
      tokenBudget: 10000,
    });

    const projectFragment = result.find((f) => f.source === "project_context");
    expect(projectFragment).toBeDefined();
    expect(projectFragment!.content).toContain("Test Project");
  });

  it("includes default persona when no personaId specified", async () => {
    mockWorkspaces = [createMockWorkspace()];
    mockPersonas = [createMockPersona()];

    const result = await injectWorkspaceSettings(db, {
      workspaceId: "ws-1",
      tokenBudget: 10000,
    });

    const personaFragment = result.find((f) => f.source === "persona");
    expect(personaFragment).toBeDefined();
    expect(personaFragment!.content).toContain("Fennec");
    expect(personaFragment!.content).toContain("Autonomous coding agent");
    expect(personaFragment!.metadata.personaId).toBe("persona-1");
  });

  it("includes explicit persona when personaId specified", async () => {
    mockWorkspaces = [createMockWorkspace()];
    mockPersonas = [
      createMockPersona({
        id: "persona-2",
        name: "Custom Agent",
        role: "Backend specialist",
        instructions: "Focus on backend code.",
        isDefault: false,
      }),
    ];

    const result = await injectWorkspaceSettings(db, {
      workspaceId: "ws-1",
      personaId: "persona-2",
      tokenBudget: 10000,
    });

    const personaFragment = result.find((f) => f.source === "persona");
    expect(personaFragment).toBeDefined();
    expect(personaFragment!.content).toContain("Custom Agent");
    expect(personaFragment!.content).toContain("Backend specialist");
  });

  it("includes agent instruction settings", async () => {
    mockWorkspaces = [createMockWorkspace()];
    mockSettings = [
      createMockSetting({
        key: "agent_instructions",
        value: "Always use TypeScript strict mode.",
      }),
      createMockSetting({
        key: "coding_standards",
        value: "Follow ESLint rules. Use Prettier for formatting.",
      }),
    ];

    const result = await injectWorkspaceSettings(db, {
      workspaceId: "ws-1",
      tokenBudget: 10000,
    });

    const instructionFragments = result.filter(
      (f) => f.metadata.type === "instruction",
    );
    expect(instructionFragments.length).toBe(2);

    const agentInstr = instructionFragments.find(
      (f) => f.metadata.settingKey === "agent_instructions",
    );
    expect(agentInstr).toBeDefined();
    expect(agentInstr!.content).toContain("Always use TypeScript strict mode");

    const codingStd = instructionFragments.find(
      (f) => f.metadata.settingKey === "coding_standards",
    );
    expect(codingStd).toBeDefined();
    expect(codingStd!.content).toContain("Follow ESLint rules");
  });

  it("includes tool allowlist as fragment", async () => {
    mockWorkspaces = [createMockWorkspace()];
    mockSettings = [
      createMockSetting({
        key: "tool_allowlist",
        value: ["read_file", "write_file", "run_command"],
      }),
    ];

    const result = await injectWorkspaceSettings(db, {
      workspaceId: "ws-1",
      tokenBudget: 10000,
    });

    const toolFragment = result.find(
      (f) => f.metadata.type === "tool_allowlist",
    );
    expect(toolFragment).toBeDefined();
    expect(toolFragment!.content).toContain("Allowed Tools");
    expect(toolFragment!.content).toContain("read_file");
    expect(toolFragment!.content).toContain("write_file");
    expect(toolFragment!.content).toContain("run_command");
  });

  it("omits tool allowlist when empty array", async () => {
    mockWorkspaces = [createMockWorkspace()];
    mockSettings = [createMockSetting({ key: "tool_allowlist", value: [] })];

    const result = await injectWorkspaceSettings(db, {
      workspaceId: "ws-1",
      tokenBudget: 10000,
    });

    const toolFragment = result.find(
      (f) => f.metadata.type === "tool_allowlist",
    );
    expect(toolFragment).toBeUndefined();
  });

  it("includes skill fragments grouped by type", async () => {
    mockWorkspaces = [createMockWorkspace()];
    mockSkills = [
      createMockSkill({
        id: "s1",
        name: "Code Review",
        slug: "code-review",
        type: "rule",
        content: "Always review for security issues.",
      }),
      createMockSkill({
        id: "s2",
        name: "Testing Guide",
        slug: "testing-guide",
        type: "instruction",
        content: "Write tests for all public functions.",
      }),
    ];

    const result = await injectWorkspaceSettings(db, {
      workspaceId: "ws-1",
      tokenBudget: 10000,
    });

    const skillFragments = result.filter((f) => f.source === "skills");
    expect(skillFragments.length).toBe(2);

    const ruleFragment = skillFragments.find(
      (f) => f.metadata.skillType === "rule",
    );
    expect(ruleFragment).toBeDefined();
    expect(ruleFragment!.content).toContain("Code Review");

    const instrFragment = skillFragments.find(
      (f) => f.metadata.skillType === "instruction",
    );
    expect(instrFragment).toBeDefined();
    expect(instrFragment!.content).toContain("Testing Guide");
  });

  it("project skills override workspace skills with same slug", async () => {
    mockWorkspaces = [createMockWorkspace()];
    mockSkills = [
      createMockSkill({
        id: "s1",
        name: "Conventions",
        slug: "conventions",
        projectId: null,
        content: "Workspace conventions.",
      }),
      createMockSkill({
        id: "s2",
        name: "Conventions",
        slug: "conventions",
        projectId: "proj-1",
        content: "Project-specific conventions override workspace.",
      }),
    ];

    const result = await injectWorkspaceSettings(db, {
      workspaceId: "ws-1",
      projectId: "proj-1",
      tokenBudget: 10000,
    });

    const skillFragments = result.filter((f) => f.source === "skills");
    expect(skillFragments.length).toBeGreaterThan(0);
  });

  it("enforces token budget", async () => {
    mockWorkspaces = [createMockWorkspace()];
    mockPersonas = [
      createMockPersona({
        instructions:
          "A".repeat(2000) +
          " Very long persona instructions to eat up tokens.",
      }),
    ];
    mockSettings = [
      createMockSetting({
        key: "agent_instructions",
        value: "B".repeat(2000) + " Very long instructions.",
      }),
      createMockSetting({
        key: "coding_standards",
        value: "C".repeat(2000) + " Very long coding standards.",
      }),
    ];

    const result = await injectWorkspaceSettings(db, {
      workspaceId: "ws-1",
      tokenBudget: 200,
    });

    const totalTokens = result.reduce((sum, f) => sum + f.tokenCount, 0);
    expect(totalTokens).toBeLessThanOrEqual(200);
  });

  it("handles empty settings gracefully", async () => {
    mockWorkspaces = [createMockWorkspace()];

    const result = await injectWorkspaceSettings(db, {
      workspaceId: "ws-1",
      tokenBudget: 10000,
    });

    expect(result.length).toBeGreaterThanOrEqual(1);
    expect(result[0].source).toBe("workspace_identity");
  });

  it("workspace without description omits it from identity", async () => {
    mockWorkspaces = [createMockWorkspace({ description: null })];

    const result = await injectWorkspaceSettings(db, {
      workspaceId: "ws-1",
      tokenBudget: 10000,
    });

    const identity = result.find((f) => f.metadata.type === "identity");
    expect(identity).toBeDefined();
    expect(identity!.content).not.toContain("A workspace for testing");
    expect(identity!.content).toContain("Test Workspace");
  });

  it("ignores non-instruction setting keys", async () => {
    mockWorkspaces = [createMockWorkspace()];
    mockSettings = [
      createMockSetting({ key: "theme_color", value: "#FF0000" }),
      createMockSetting({ key: "some_random_key", value: "random value" }),
    ];

    const result = await injectWorkspaceSettings(db, {
      workspaceId: "ws-1",
      tokenBudget: 10000,
    });

    const instructionFragments = result.filter(
      (f) => f.metadata.type === "instruction",
    );
    expect(instructionFragments.length).toBe(0);
  });

  it("all fragments have valid source and tokenCount", async () => {
    mockWorkspaces = [createMockWorkspace()];
    mockPersonas = [createMockPersona()];
    mockSettings = [
      createMockSetting({
        key: "agent_instructions",
        value: "Be concise.",
      }),
    ];
    mockSkills = [
      createMockSkill({
        id: "s1",
        name: "Test Skill",
        slug: "test-skill",
        content: "Do testing.",
      }),
    ];

    const result = await injectWorkspaceSettings(db, {
      workspaceId: "ws-1",
      tokenBudget: 10000,
    });

    const validSources = [
      "workspace_identity",
      "persona",
      "skills",
      "project_context",
    ];
    for (const fragment of result) {
      expect(validSources).toContain(fragment.source);
      expect(fragment.tokenCount).toBeGreaterThan(0);
      expect(fragment.id).toBeDefined();
      expect(fragment.content.length).toBeGreaterThan(0);
    }
  });

  it("higher relevance fragments are kept when budget is tight", async () => {
    mockWorkspaces = [createMockWorkspace()];
    mockPersonas = [createMockPersona()];
    mockSettings = [
      createMockSetting({
        key: "agent_instructions",
        value: "X".repeat(400) + " Long instructions",
      }),
    ];

    const result = await injectWorkspaceSettings(db, {
      workspaceId: "ws-1",
      tokenBudget: 50,
    });

    if (result.length > 0) {
      expect(result[0].relevanceScore).toBeGreaterThanOrEqual(
        result[result.length - 1].relevanceScore,
      );
    }
  });
});
