# Debug Issue

Investigate and fix a bug or issue. Pass the error message, file, or description as $ARGUMENTS.

## Steps

1. **Reproduce**: Understand the issue from $ARGUMENTS. If it's a build error, run `pnpm build` to reproduce. If it's a test failure, run `pnpm test` to reproduce.

2. **Locate**: Find the relevant source files. Use grep/glob to search for error messages, function names, or type names mentioned in the error.

3. **Read context**: Read the affected file(s) in full. Understand the surrounding code — what it does, what it depends on, what depends on it.

4. **Root cause**: Identify the root cause. Common issues:
   - Missing `.js` extension in imports
   - `noUnusedLocals`/`noUnusedParameters` violations
   - Type mismatches from interface changes
   - Missing barrel exports in `index.ts`
   - Circular dependency between packages
   - Event handler not properly error-isolated

5. **Fix**: Make the minimal fix. Don't refactor surrounding code unless directly related to the bug.

6. **Verify**: Run `pnpm build` and `pnpm test --filter @fennec/core` to confirm the fix.

7. **Check for similar issues**: Search the codebase for the same pattern that caused the bug. Fix other instances if found.

8. **Report**: What was wrong, what was fixed, and whether any follow-up is needed.
