import { describe, it, expect } from "vitest";
import { parseMarkdownTasks } from "./markdown-parser.js";
import { parseYamlTasks } from "./yaml-parser.js";
import { importTasks, parseTasks, type ImportTaskStore } from "./importer.js";

// --- Markdown parser ---

describe("parseMarkdownTasks", () => {
  it("parses tasks with all fields", () => {
    const md = `
# Epic: Auth System

## Task: Set up OAuth
- Priority: high
- Deps: database-setup
- Description: Implement OAuth2 with Google and GitHub providers
- Criteria:
  - Google OAuth works
  - GitHub OAuth works

## Task: Add session management
- Priority: medium
- Deps: set-up-oauth
- Description: Implement session tokens and refresh flow
`;
    const tasks = parseMarkdownTasks(md);

    expect(tasks).toHaveLength(2);

    expect(tasks[0]).toEqual({
      id: "set-up-oauth",
      title: "Set up OAuth",
      priority: "high",
      deps: ["database-setup"],
      description: "Implement OAuth2 with Google and GitHub providers",
      acceptanceCriteria: "- Google OAuth works\n- GitHub OAuth works",
    });

    expect(tasks[1]).toEqual({
      id: "add-session-management",
      title: "Add session management",
      priority: "medium",
      deps: ["set-up-oauth"],
      description: "Implement session tokens and refresh flow",
      acceptanceCriteria: null,
    });
  });

  it("handles tasks without optional fields", () => {
    const md = `## Task: Simple task\n`;
    const tasks = parseMarkdownTasks(md);

    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toEqual({
      id: "simple-task",
      title: "Simple task",
      priority: "medium",
      deps: [],
      description: null,
      acceptanceCriteria: null,
    });
  });

  it("handles multiple deps", () => {
    const md = `
## Task: Final step
- Deps: step-a, step-b, step-c
`;
    const tasks = parseMarkdownTasks(md);
    expect(tasks[0]!.deps).toEqual(["step-a", "step-b", "step-c"]);
  });

  it("returns empty for content with no tasks", () => {
    expect(parseMarkdownTasks("# Just a heading\nSome text")).toEqual([]);
    expect(parseMarkdownTasks("")).toEqual([]);
  });

  it("handles task headers without 'Task:' prefix", () => {
    const md = `## Implement login\n- Priority: high\n`;
    const tasks = parseMarkdownTasks(md);
    expect(tasks).toHaveLength(1);
    expect(tasks[0]!.title).toBe("Implement login");
  });
});

// --- YAML parser ---

describe("parseYamlTasks", () => {
  it("parses tasks with all fields", () => {
    const yaml = `
tasks:
  - id: auth-oauth
    title: Set up OAuth
    priority: high
    deps: [database-setup]
    description: Implement OAuth2 with Google and GitHub providers
    criteria:
      - Google OAuth works
      - GitHub OAuth works
  - id: session-mgmt
    title: Add session management
    priority: medium
    deps: [auth-oauth]
    description: Implement session tokens and refresh flow
`;
    const tasks = parseYamlTasks(yaml);

    expect(tasks).toHaveLength(2);

    expect(tasks[0]).toEqual({
      id: "auth-oauth",
      title: "Set up OAuth",
      priority: "high",
      deps: ["database-setup"],
      description: "Implement OAuth2 with Google and GitHub providers",
      acceptanceCriteria: "- Google OAuth works\n- GitHub OAuth works",
    });

    expect(tasks[1]).toEqual({
      id: "session-mgmt",
      title: "Add session management",
      priority: "medium",
      deps: ["auth-oauth"],
      description: "Implement session tokens and refresh flow",
      acceptanceCriteria: null,
    });
  });

  it("auto-generates id from title when id is missing", () => {
    const yaml = `
tasks:
  - title: My Cool Feature
    priority: low
`;
    const tasks = parseYamlTasks(yaml);
    expect(tasks[0]!.id).toBe("my-cool-feature");
  });

  it("defaults priority to medium for invalid values", () => {
    const yaml = `
tasks:
  - title: Test
    priority: critical
`;
    const tasks = parseYamlTasks(yaml);
    expect(tasks[0]!.priority).toBe("medium");
  });

  it("skips entries without title", () => {
    const yaml = `
tasks:
  - id: no-title
    priority: high
  - title: Valid task
`;
    const tasks = parseYamlTasks(yaml);
    expect(tasks).toHaveLength(1);
    expect(tasks[0]!.title).toBe("Valid task");
  });

  it("returns empty for invalid YAML", () => {
    expect(parseYamlTasks("not: a: valid: tasks: structure")).toEqual([]);
    expect(parseYamlTasks("")).toEqual([]);
  });
});

// --- Importer ---

describe("importTasks", () => {
  function createMockStore(): ImportTaskStore & { calls: { tasks: Record<string, unknown>[]; deps: [string, string][] } } {
    let counter = 0;
    const calls = { tasks: [] as Record<string, unknown>[], deps: [] as [string, string][] };

    return {
      calls,
      async createTask(data: Record<string, unknown>) {
        calls.tasks.push(data);
        counter++;
        const id = `uuid-${counter}`;
        return { id, title: data["title"] as string };
      },
      async addDependency(taskId: string, dependsOnTaskId: string) {
        calls.deps.push([taskId, dependsOnTaskId]);
      },
    };
  }

  it("imports markdown tasks and resolves dependencies", async () => {
    const store = createMockStore();
    const md = `
## Task: Database setup
- Priority: high

## Task: Set up OAuth
- Priority: high
- Deps: database-setup
`;
    const result = await importTasks(store, "proj-1", "markdown", md);

    expect(result.created).toBe(2);
    expect(result.skipped).toBe(0);
    expect(result.errors).toEqual([]);
    expect(result.tasks).toHaveLength(2);
    expect(result.tasks[0]!.id).toBe("uuid-1");
    expect(result.tasks[1]!.id).toBe("uuid-2");

    // Dependency: "Set up OAuth" (uuid-2) depends on "Database setup" (uuid-1)
    expect(store.calls.deps).toEqual([["uuid-2", "uuid-1"]]);
  });

  it("imports yaml tasks", async () => {
    const store = createMockStore();
    const yaml = `
tasks:
  - id: task-a
    title: Task A
  - id: task-b
    title: Task B
    deps: [task-a]
`;
    const result = await importTasks(store, "proj-1", "yaml", yaml);

    expect(result.created).toBe(2);
    expect(store.calls.deps).toEqual([["uuid-2", "uuid-1"]]);
  });

  it("skips deps that are not in the batch", async () => {
    const store = createMockStore();
    const yaml = `
tasks:
  - id: task-a
    title: Task A
    deps: [external-task]
`;
    const result = await importTasks(store, "proj-1", "yaml", yaml);

    expect(result.created).toBe(1);
    expect(store.calls.deps).toEqual([]);
    expect(result.errors).toEqual([]);
  });

  it("returns errors when store.createTask fails", async () => {
    const store = createMockStore();
    store.createTask = async () => {
      throw new Error("DB connection lost");
    };

    const yaml = `
tasks:
  - title: Will fail
`;
    const result = await importTasks(store, "proj-1", "yaml", yaml);

    expect(result.created).toBe(0);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]!.title).toBe("Will fail");
    expect(result.errors[0]!.error).toBe("DB connection lost");
  });

  it("returns empty result for empty content", async () => {
    const store = createMockStore();
    const result = await importTasks(store, "proj-1", "markdown", "");

    expect(result.created).toBe(0);
    expect(result.skipped).toBe(0);
    expect(result.errors).toEqual([]);
    expect(result.tasks).toEqual([]);
  });

  it("passes correct data to createTask", async () => {
    const store = createMockStore();
    const yaml = `
tasks:
  - title: My Task
    priority: high
    description: Do the thing
    criteria:
      - Thing is done
`;
    await importTasks(store, "proj-1", "yaml", yaml);

    expect(store.calls.tasks[0]).toEqual({
      projectId: "proj-1",
      title: "My Task",
      description: "Do the thing",
      priority: "high",
      status: "open",
      acceptanceCriteria: "- Thing is done",
    });
  });
});

// --- parseTasks routing ---

describe("parseTasks", () => {
  it("routes to markdown parser", () => {
    const result = parseTasks("markdown", "## Task: Hello\n");
    expect(result).toHaveLength(1);
    expect(result[0]!.title).toBe("Hello");
  });

  it("routes to yaml parser", () => {
    const result = parseTasks("yaml", "tasks:\n  - title: Hello\n");
    expect(result).toHaveLength(1);
    expect(result[0]!.title).toBe("Hello");
  });
});
