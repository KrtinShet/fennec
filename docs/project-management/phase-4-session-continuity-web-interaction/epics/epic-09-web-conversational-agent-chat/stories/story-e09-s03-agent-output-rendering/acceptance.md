# E09-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Agent output renders beautifully

- [ ] User, assistant, and system messages have distinct visual styles
- [ ] Messages support markdown (bold, italic, lists, links)
- [ ] Timestamps are visible and correctly formatted
- [ ] Layout is clean and readable on various screen sizes

### AC2: Tool calls are displayed with expandable detail

- [ ] Tool name is visible without expanding
- [ ] Input and output are hidden by default, expandable on click
- [ ] JSON content is formatted and syntax highlighted
- [ ] Tool status (running, success, error) is visually indicated

### AC3: Streaming text displays with cursor animation

- [ ] Text appears incrementally as it streams
- [ ] Blinking cursor shows at the end during streaming
- [ ] Cursor disappears when streaming completes
- [ ] No visual flicker or layout jumps during streaming

### AC4: Code blocks have syntax highlighting

- [ ] Fenced code blocks render with language-appropriate highlighting
- [ ] Language label is shown in the code block header
- [ ] Copy button works and copies code to clipboard
- [ ] Common languages (TS, JS, Python, Bash) highlight correctly
