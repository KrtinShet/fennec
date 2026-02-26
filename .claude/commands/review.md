# Code Review

Review all changes since the last commit (or a specific commit/branch if provided via $ARGUMENTS).

## Steps

1. **Identify scope**: Run `git diff --stat HEAD` (or `git diff --stat $ARGUMENTS` if a ref is provided) to see what files changed.

2. **Read each changed file** in full. For every file, check:
   - **Type safety**: Are types correct? Any `any` casts that should be narrowed? Missing null checks?
   - **Error handling**: Are errors caught and handled? Are async operations properly awaited? Is error isolation maintained (one handler failing shouldn't crash others)?
   - **Plugin contract**: If the file implements a plugin, does it fully satisfy the interface from `packages/core/src/types.ts`?
   - **ESM compliance**: Are all local imports using `.js` extensions? Is `"type": "module"` respected?
   - **Security**: No secrets hardcoded? No command injection via unsanitized inputs to `execFile`/`spawn`? No XSS in React components?
   - **Unused code**: `noUnusedLocals` and `noUnusedParameters` are enforced. Any dead code?
   - **Edge cases**: Empty arrays, null returns, missing optional fields, race conditions in async code.
   - **Naming**: Are names clear and consistent with existing patterns? (camelCase for vars/functions, PascalCase for types/classes)

3. **Run the build**: `pnpm build --filter='!@fennec/web'` — report any TypeScript errors.

4. **Run tests**: `pnpm test --filter @fennec/core` — report any failures.

5. **Summary**: List issues found as a table:
   | File | Line | Severity | Issue |
   Severity levels: `critical` (blocks commit), `warning` (should fix), `nit` (optional improvement)

6. If all checks pass, say: "Review passed — ready to commit."
