# Pre-flight Check

Quick sanity check before starting work on a task. Run this at the beginning of any work session.

## Steps

1. **Git status**: Show current branch, uncommitted changes, last 5 commits.

2. **Build health**: Run `pnpm build` and report pass/fail. If build is broken, identify which package fails and why.

3. **Test health**: Run `pnpm test --filter @fennec/core` and report pass/fail count.

4. **Dependency audit**: Run `pnpm ls --depth 0` to verify all workspace packages are linked correctly.

5. **Plugin inventory**: List all 8 plugin slots and their current implementations:
   - agent → agent-claude-code
   - runtime → runtime-process
   - workspace → workspace-worktree
   - scm → scm-github
   - tracker → (none)
   - notifier → notifier-desktop
   - knowledge → @fennec/knowledge
   - visual → (none)

6. **Chorus status**: If Chorus MCP is connected, check for any assigned tasks or pending notifications.

7. **Summary**: "Pre-flight passed" or list what needs fixing before work can begin.
