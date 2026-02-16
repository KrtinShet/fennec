import type { WorkspaceTemplate } from "../types";

export const soloDeveloperTemplate: WorkspaceTemplate = {
  id: "solo-developer",
  name: "Solo Developer",
  description:
    "Perfect for individual developers. Comes with a single project, coding-focused skills, and a full-stack assistant persona.",
  icon: "👨‍💻",
  projects: [
    {
      name: "My Project",
      description: "Your main development project",
    },
  ],
  skills: [
    {
      name: "Code Style",
      slug: "code-style",
      type: "rule",
      content:
        "Follow consistent code style: use meaningful variable names, keep functions small and focused, prefer composition over inheritance, and write self-documenting code with minimal comments.",
    },
    {
      name: "Testing Standards",
      slug: "testing-standards",
      type: "instruction",
      content:
        "Write unit tests for all new functions. Use descriptive test names that explain the expected behavior. Aim for high coverage on business logic. Use mocks sparingly — prefer integration tests where practical.",
    },
  ],
  personas: [
    {
      name: "Fennec",
      role: "Full-Stack Developer",
      avatar: "🦊",
      instructions:
        "You are a skilled full-stack developer. Write clean, well-tested code. Prefer simplicity over cleverness. Explain your reasoning when making architectural decisions. Follow project conventions and suggest improvements when appropriate.",
    },
  ],
  settings: {
    "agent.defaultModel": "sonnet",
    "agent.maxConcurrentTasks": 2,
  },
};
