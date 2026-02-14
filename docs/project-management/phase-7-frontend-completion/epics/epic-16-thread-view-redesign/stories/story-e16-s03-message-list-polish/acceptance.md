# E16-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Messages render beautifully with tool calls, diffs, costs, and timestamps

- [ ] System messages render with distinct styling (centered, muted)
- [ ] Tool call messages show correct icon per tool type
- [ ] Tool call details are collapsible and expand to show input/output
- [ ] File edit diffs render with syntax highlighting
- [ ] Cost indicators show token counts and USD cost per turn
- [ ] Timestamps display relative times and group by date

### AC2: Tool call rendering is informative and compact

- [ ] Each tool type has a recognizable icon
- [ ] Tool call headers show tool name, file path, and status
- [ ] Completed tool calls are collapsed by default to reduce visual noise
- [ ] Failed tool calls are visually distinct (red/error styling)

### AC3: Diff viewer works correctly

- [ ] Side-by-side and unified views both render correctly
- [ ] Syntax highlighting matches the file type
- [ ] Line numbers are shown
- [ ] Dark theme styling is consistent

### AC4: Copy functionality works

- [ ] Code block copy button appears on hover
- [ ] Message copy button copies the full message text
- [ ] "Copied!" feedback displays after clicking
- [ ] Copy works across all browsers (clipboard API)

### AC5: Performance is acceptable

- [ ] Long threads (100+ messages) scroll smoothly
- [ ] Tool call collapse/expand is instant
- [ ] Diff rendering does not cause layout shifts
