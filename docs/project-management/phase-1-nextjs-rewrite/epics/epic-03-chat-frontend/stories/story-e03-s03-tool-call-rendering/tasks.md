# E03-S03 Tasks — Tool Call Rendering

**Estimate:** 8 hours (1 day)

## T1. ToolCallCard Component

- Collapsible card with tool name as header
- Shows tool input summary when collapsed (e.g., file path, command)
- Expands to show full input/output
- Most recent tool call expanded by default, older ones collapsed
- Smooth expand/collapse animation

## T2. Edit Tool Renderer

- Shows file path and +green/-red line counts as summary
- Expands to show the actual diff with syntax highlighting
- Green for additions, red for deletions
- Reference: terragon-labs `tools/` directory

## T3. Bash Tool Renderer

- Shows command as summary (e.g., `$ pnpm build`)
- Expands to show output with ANSI color support
- Convert ANSI escape codes to HTML spans for proper rendering
- Truncate very long output with "Show more" toggle

## T4. Read Tool Renderer

- Shows file path as summary
- Expands to show file preview with line numbers and syntax highlighting
- Language detection from file extension

## T5. Write Tool Renderer

- Shows file path as summary
- Expands to show full file content with syntax highlighting
- Language detection from file extension

## T6. Grouping

- When multiple tool calls happen in sequence (agent "working" phase), group them under a "Working..." collapsible section
- Only show the last tool call expanded within the group
- Show count of grouped tool calls (e.g., "Working... (7 tool calls)")
- Reference: terragon-labs `groupParts` logic in `chat-message.tsx`

## T7. Verification

- Tool call cards render for each tool type (Edit, Bash, Read, Write)
- Collapsing/expanding works with smooth animation
- Grouped tool calls show summary with count
- Most recent tool call is expanded by default
- Build passes: `pnpm build --filter @fennec/web-next`
