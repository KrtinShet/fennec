# Sprint Plan

Plan and execute a sprint of work using agent teams. Pass the sprint goal or list of tasks as $ARGUMENTS.

## Steps

1. **Define scope**: Parse $ARGUMENTS to identify what needs to be built. Break down into discrete tasks with clear boundaries (each task = one package or one feature within a package).

2. **Dependency analysis**: Determine task dependencies. Which tasks can run in parallel? Which must be sequential? Create a dependency graph.

3. **Team composition**: Decide how many agents are needed. Typical roles:
   - core-dev — packages/core changes
   - db-dev — packages/db schema + migrations
   - plugin-dev — packages/plugins/* implementations
   - web-dev — apps/web React components
   - daemon-dev — apps/daemon server + routes
   - cli-dev — apps/cli commands

4. **Pre-flight**: Run `/preflight` to verify the codebase is healthy before starting.

5. **Create team**: Use `TeamCreate` to create a team. Create tasks with `TaskCreate`, set up dependencies with `TaskUpdate`.

6. **Spawn agents**: Launch teammates with `Task` tool, assign work via `SendMessage`. Each agent gets:
   - Clear task description
   - List of files they own (no overlap with other agents)
   - Build verification command
   - Explicit instruction not to modify `packages/core/src/types.ts`

7. **Monitor**: As agents report completion, verify their builds. Resolve any merge conflicts between agent outputs.

8. **Finalize**: Run `/verify` for full build + test verification. Run `/review` for code review. Commit when everything passes.

9. **Chorus update**: Run `/chorus-sync` to update task statuses on the Chorus board.
