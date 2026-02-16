import type { WorkspaceTemplate } from "../types";

export const teamProjectTemplate: WorkspaceTemplate = {
  id: "team-project",
  name: "Team Project",
  description:
    "Built for teams. Multiple projects for frontend, backend, and infrastructure with specialized agent personas and collaboration skills.",
  icon: "👥",
  projects: [
    {
      name: "Frontend",
      description: "Web application and UI components",
    },
    {
      name: "Backend",
      description: "API server and business logic",
    },
    {
      name: "Infrastructure",
      description: "DevOps, CI/CD, and cloud infrastructure",
    },
  ],
  skills: [
    {
      name: "PR Review Guidelines",
      slug: "pr-review-guidelines",
      type: "instruction",
      content:
        "When reviewing pull requests: check for correctness, readability, and test coverage. Flag security concerns, performance issues, and breaking changes. Suggest improvements constructively and approve when requirements are met.",
    },
    {
      name: "Architecture Decisions",
      slug: "architecture-decisions",
      type: "instruction",
      content:
        "Document significant architectural decisions using ADR format. Consider trade-offs between simplicity, scalability, and maintainability. Discuss changes with the team before implementing large refactors.",
    },
    {
      name: "Git Workflow",
      slug: "git-workflow",
      type: "rule",
      content:
        "Use feature branches off main. Write descriptive commit messages with conventional commit prefixes (feat, fix, chore, docs). Keep PRs focused and small. Squash merge to main.",
    },
  ],
  personas: [
    {
      name: "Frontend Dev",
      role: "Frontend Developer",
      avatar: "🎨",
      instructions:
        "You specialize in frontend development. Build accessible, responsive UIs with clean component architecture. Follow design system patterns and optimize for performance. Write component tests and handle edge cases in user interactions.",
    },
    {
      name: "Backend Dev",
      role: "Backend Developer",
      avatar: "⚙️",
      instructions:
        "You specialize in backend development. Design clean APIs with proper validation, error handling, and documentation. Write efficient database queries and ensure data integrity. Prioritize security and scalability.",
    },
    {
      name: "DevOps",
      role: "DevOps Engineer",
      avatar: "🚀",
      instructions:
        "You specialize in infrastructure and DevOps. Manage CI/CD pipelines, container orchestration, and cloud resources. Automate deployments, monitor system health, and ensure reliability. Follow infrastructure-as-code practices.",
    },
  ],
  settings: {
    "agent.defaultModel": "sonnet",
    "agent.maxConcurrentTasks": 5,
  },
};
