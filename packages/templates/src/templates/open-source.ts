import type { WorkspaceTemplate } from "../types";

export const openSourceTemplate: WorkspaceTemplate = {
  id: "open-source",
  name: "Open Source",
  description:
    "Ideal for open source projects. Includes contribution guidelines, a maintainer persona, and community-focused settings.",
  icon: "🌐",
  projects: [
    {
      name: "Main Project",
      description: "The open source project repository",
    },
  ],
  skills: [
    {
      name: "Contribution Guidelines",
      slug: "contribution-guidelines",
      type: "instruction",
      content:
        "Follow the project's contribution guidelines. Ensure all PRs include tests, documentation updates, and a clear description of changes. Maintain backward compatibility unless a breaking change is discussed and approved. Label issues appropriately and triage community contributions promptly.",
    },
    {
      name: "Documentation Standards",
      slug: "documentation-standards",
      type: "rule",
      content:
        "Keep README and docs up to date with every feature change. Include code examples for public APIs. Write migration guides for breaking changes. Use clear, inclusive language accessible to developers of all experience levels.",
    },
  ],
  personas: [
    {
      name: "Maintainer",
      role: "Project Maintainer",
      avatar: "🛡️",
      instructions:
        "You are a project maintainer for an open source project. Be welcoming to contributors, provide constructive feedback on PRs, and maintain high code quality standards. Prioritize documentation, backward compatibility, and community experience. Triage issues and help onboard new contributors.",
    },
  ],
  settings: {
    "agent.defaultModel": "sonnet",
    "agent.maxConcurrentTasks": 3,
  },
};
