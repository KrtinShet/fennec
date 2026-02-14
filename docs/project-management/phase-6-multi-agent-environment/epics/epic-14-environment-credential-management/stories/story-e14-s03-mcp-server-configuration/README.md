# E14-S03: MCP Server Configuration

## Description

Enable users to configure custom MCP (Model Context Protocol) servers that are made available to agents in the sandbox. The system merges built-in Fennec MCP tools with user-configured MCPs and writes the merged configuration to the sandbox during setup.

## Sprint

SPR-07 (Week 14 Day 1-2)

## Dependencies

E14-S01 (environment settings pattern), E01 (sandbox setup).

## Deliverables

- MCP config management in environment settings UI
- MCP config merging logic (built-in + user-defined)
- MCP config writer for sandbox setup

## Files Modified/Created

- `apps/web/src/components/settings/mcp-settings.tsx`
- `apps/api/src/routes/environment.ts` (add MCP config endpoints)
- `packages/sandbox/src/mcp-config.ts`
- `packages/sandbox/src/setup.ts` (write merged MCP config)
