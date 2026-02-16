export const SKILL_TEMPLATES = [
  {
    name: "Code Style Guide",
    slug: "code-style",
    type: "rule" as const,
    content: `## Code Style

- Use TypeScript strict mode
- Prefer named exports
- Use meaningful variable names
- Keep functions under 30 lines
- Add JSDoc for public APIs`,
  },
  {
    name: "Testing Requirements",
    slug: "testing",
    type: "rule" as const,
    content: `## Testing

- Write unit tests for all business logic
- Use descriptive test names
- Test edge cases and error paths
- Aim for 80%+ code coverage
- Use test factories for fixtures`,
  },
  {
    name: "Architecture Guidelines",
    slug: "architecture",
    type: "instruction" as const,
    content: `## Architecture

- Follow clean architecture principles
- Keep domain logic independent of framework
- Use dependency injection
- Separate concerns: routes → services → repositories
- Never import from implementation details`,
  },
  {
    name: "Git Workflow",
    slug: "git-workflow",
    type: "instruction" as const,
    content: `## Git Workflow

- Create feature branches from main
- Use conventional commit messages (feat:, fix:, chore:)
- Keep commits atomic and focused
- Squash merge to main
- Delete branches after merge`,
  },
  {
    name: "Security Checklist",
    slug: "security",
    type: "rule" as const,
    content: `## Security

- Never hardcode secrets or credentials
- Validate all user input
- Use parameterized queries
- Sanitize output to prevent XSS
- Follow OWASP Top 10 guidelines`,
  },
];
