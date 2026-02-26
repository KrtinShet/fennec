# Implement Feature

Structured implementation workflow for a new feature or task. Pass the feature description as $ARGUMENTS.

## Steps

1. **Understand**: Read the feature description from $ARGUMENTS. Identify which packages are affected.

2. **Plan**: List the files that need to be created or modified. Identify dependencies between changes (what must be done first).

3. **Check types.ts**: Read `packages/core/src/types.ts` to understand the plugin interfaces. If the feature needs a new interface or type, STOP and discuss before modifying types.ts.

4. **Implement**: Make the changes. For each file:
   - Read the existing file first
   - Make minimal, focused changes
   - Follow existing patterns in the codebase
   - Use `.js` extensions in all imports
   - Add barrel exports to `index.ts` if creating new modules

5. **Build check**: Run `pnpm build --filter <affected-packages>` after implementation. Fix any TypeScript errors immediately.

6. **Test**: If the feature touches `packages/core/`, run `pnpm test --filter @fennec/core`. Write new tests if adding new public APIs.

7. **Verify**: Run `/verify` to do a full verification pass.

8. **Report**: Summarize what was implemented:
   - Files created/modified
   - New exports added
   - Any follow-up tasks needed
