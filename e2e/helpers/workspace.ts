import { type Page } from "@playwright/test";

export interface TestWorkspace {
  id: string;
  name: string;
  slug: string;
}

export interface TestProject {
  id: string;
  name: string;
  workspaceId: string;
}

export interface TestThread {
  id: string;
  title: string | null;
  workspaceId: string;
  projectId: string | null;
}

export interface TestSkill {
  id: string;
  name: string;
  slug: string;
  type: "instruction" | "rule" | "template";
  content: string;
  workspaceId: string;
}

export interface TestFlow {
  id: string;
  name: string;
  description: string | null;
  projectId: string;
  status: "active" | "disabled" | "draft";
}

/**
 * Create a test workspace
 */
export async function createTestWorkspace(
  page: Page,
  data?: Partial<{ name: string; slug: string; description: string }>,
): Promise<TestWorkspace> {
  const timestamp = Date.now();
  const workspaceData = {
    name: data?.name ?? `Test Workspace ${timestamp}`,
    slug: data?.slug ?? `test-workspace-${timestamp}`,
    description: data?.description ?? "A test workspace",
  };

  const response = await page.request.post(
    "http://localhost:3001/api/workspaces",
    {
      data: workspaceData,
    },
  );

  if (!response.ok()) {
    throw new Error(
      `Failed to create workspace: ${response.status()} ${await response.text()}`,
    );
  }

  const workspace = await response.json();
  return workspace as TestWorkspace;
}

/**
 * Create a test project within a workspace
 */
export async function createTestProject(
  page: Page,
  workspaceId: string,
  data?: Partial<{ name: string; description: string }>,
): Promise<TestProject> {
  const timestamp = Date.now();
  const projectData = {
    name: data?.name ?? `Test Project ${timestamp}`,
    description: data?.description ?? "A test project",
  };

  const response = await page.request.post(
    `http://localhost:3001/api/workspaces/${workspaceId}/projects`,
    {
      data: projectData,
    },
  );

  if (!response.ok()) {
    throw new Error(
      `Failed to create project: ${response.status()} ${await response.text()}`,
    );
  }

  const project = await response.json();
  return project as TestProject;
}

/**
 * Create a test thread within a workspace
 */
export async function createTestThread(
  page: Page,
  workspaceId: string,
  data?: Partial<{ title: string; projectId: string; type: string }>,
): Promise<TestThread> {
  const threadData = {
    title: data?.title ?? `Test Thread ${Date.now()}`,
    projectId: data?.projectId ?? null,
    type: data?.type ?? "freeform",
  };

  const response = await page.request.post(
    `http://localhost:3001/api/workspaces/${workspaceId}/threads`,
    {
      data: threadData,
    },
  );

  if (!response.ok()) {
    throw new Error(
      `Failed to create thread: ${response.status()} ${await response.text()}`,
    );
  }

  const thread = await response.json();
  return thread as TestThread;
}

/**
 * Create a test skill within a workspace
 */
export async function createTestSkill(
  page: Page,
  workspaceId: string,
  data?: Partial<{
    name: string;
    slug: string;
    type: "instruction" | "rule" | "template";
    content: string;
    projectId: string;
  }>,
): Promise<TestSkill> {
  const timestamp = Date.now();
  const skillData = {
    name: data?.name ?? `Test Skill ${timestamp}`,
    slug: data?.slug ?? `test-skill-${timestamp}`,
    type: data?.type ?? "instruction",
    content: data?.content ?? "This is a test skill",
    projectId: data?.projectId ?? null,
  };

  const response = await page.request.post(
    `http://localhost:3001/api/workspaces/${workspaceId}/skills`,
    {
      data: skillData,
    },
  );

  if (!response.ok()) {
    throw new Error(
      `Failed to create skill: ${response.status()} ${await response.text()}`,
    );
  }

  const skill = await response.json();
  return skill as TestSkill;
}

/**
 * Create a test flow within a project
 */
export async function createTestFlow(
  page: Page,
  projectId: string,
  data?: Partial<{
    name: string;
    description: string;
    status: "active" | "disabled" | "draft";
    config: Record<string, unknown>;
  }>,
): Promise<TestFlow> {
  const timestamp = Date.now();
  const flowData = {
    name: data?.name ?? `Test Flow ${timestamp}`,
    description: data?.description ?? "A test flow",
    status: data?.status ?? "draft",
    config: data?.config ?? {},
  };

  const response = await page.request.post(
    `http://localhost:3001/api/projects/${projectId}/flows`,
    {
      data: flowData,
    },
  );

  if (!response.ok()) {
    throw new Error(
      `Failed to create flow: ${response.status()} ${await response.text()}`,
    );
  }

  const flow = await response.json();
  return flow as TestFlow;
}

/**
 * Create a complete test workspace with project, thread, and other resources
 */
export async function createTestWorkspaceWithResources(
  page: Page,
  options?: {
    workspace?: Partial<{ name: string; slug: string; description: string }>;
    project?: Partial<{ name: string; description: string }>;
    thread?: Partial<{ title: string; type: string }>;
    skills?: Array<
      Partial<{
        name: string;
        type: "instruction" | "rule" | "template";
        content: string;
      }>
    >;
    flow?: Partial<{ name: string; description: string }>;
  },
): Promise<{
  workspace: TestWorkspace;
  project?: TestProject;
  thread?: TestThread;
  skills?: TestSkill[];
  flow?: TestFlow;
}> {
  const workspace = await createTestWorkspace(page, options?.workspace);

  let project: TestProject | undefined;
  let thread: TestThread | undefined;
  let skills: TestSkill[] | undefined;
  let flow: TestFlow | undefined;

  if (options?.project) {
    project = await createTestProject(page, workspace.id, options.project);
  }

  if (options?.thread) {
    thread = await createTestThread(page, workspace.id, {
      ...options.thread,
      projectId: project?.id,
    });
  }

  if (options?.skills && options.skills.length > 0) {
    skills = [];
    for (const skillData of options.skills) {
      const skill = await createTestSkill(page, workspace.id, skillData);
      skills.push(skill);
    }
  }

  if (options?.flow && project) {
    flow = await createTestFlow(page, project.id, options.flow);
  }

  return { workspace, project, thread, skills, flow };
}
