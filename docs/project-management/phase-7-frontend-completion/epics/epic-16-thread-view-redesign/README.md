# E16: Thread View Redesign

## Overview

Redesign the thread view as a split panel layout with chat on the left and a terminal (xterm.js) on the right. Polish message rendering to support tool calls, diffs, cost indicators, and timestamps. This is critical for the web agent interaction experience.

## Priority

HIGH -- Critical for web agent interaction. The thread view is the primary interface for working with AI agents.

## Dependencies

- E09 (Chat Components) -- existing chat message components to extend
- E10 (Terminal Panel) -- xterm.js terminal integration

## Stories

| ID      | Story                                                                                        | Estimate        | Status      |
| ------- | -------------------------------------------------------------------------------------------- | --------------- | ----------- |
| E16-S01 | [Split Panel Layout (Chat + Terminal)](./stories/story-e16-s01-split-panel-layout/README.md) | Week 15 Day 1-2 | Not Started |
| E16-S02 | [Thread Header & Controls](./stories/story-e16-s02-thread-header-controls/README.md)         | Week 15 Day 2-3 | Not Started |
| E16-S03 | [Message List Polish](./stories/story-e16-s03-message-list-polish/README.md)                 | Week 15 Day 3-5 | Not Started |

## Technical Notes

- Thread view is the most complex frontend component -- it combines chat, terminal, tool call rendering, and diff viewing
- xterm.js provides the terminal emulator in the right panel
- Tool call rendering requires icon mapping per tool type (Edit, Bash, Read, Write, Glob, Grep)
- Diff rendering should use syntax highlighting with before/after comparison
- Panel resize state should persist in localStorage
