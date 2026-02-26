# Add Plugin

Create a new plugin implementation for one of the 8 plugin slots. Pass the plugin name and slot as $ARGUMENTS (e.g., "tracker-linear tracker" or "notifier-slack notifier").

## Steps

1. **Parse arguments**: Extract plugin name and slot from $ARGUMENTS. Validate that the slot is one of: agent, runtime, workspace, scm, tracker, notifier, knowledge, visual.

2. **Read the interface**: Read `packages/core/src/types.ts` and find the interface for the target slot. Understand every method, its parameters, and return types.

3. **Scaffold the package**:
   ```
   packages/plugins/<plugin-name>/
     package.json       — name: @fennec/plugin-<name>, deps: @fennec/core workspace:*
     tsconfig.json      — extends ../../../tsconfig.base.json
     src/
       index.ts         — Plugin implementation + manifest + create() export
   ```

4. **Implement**: Write the plugin implementation:
   - Export `manifest: PluginManifest` with correct name, slot, version
   - Export `create(config): <SlotPlugin>` factory function
   - Export `default: PluginModule<SlotPlugin>` for loader compatibility
   - Implement every method from the slot's interface
   - Add a config interface for plugin-specific settings
   - Handle errors gracefully

5. **Install dependencies**: Run `pnpm install` if new dependencies were added.

6. **Build**: Run `pnpm build --filter @fennec/plugin-<name>` and fix any errors.

7. **Update CLAUDE.md**: Add the new plugin to the project structure section.

8. **Report**: Summary of what was created and how to use it with the PluginLoader.
