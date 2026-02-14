# E17: Command Bar

## Overview

Implement a command bar (Cmd+K) for fast entity search and navigation across threads, tasks, projects, and repositories. Provides quick actions and recent history for power-user workflows.

## Priority

MEDIUM -- Standalone feature that significantly improves navigation UX.

## Dependencies

None. This is a standalone feature that can be developed independently.

## Stories

| ID      | Story                                                                                      | Estimate        | Status      |
| ------- | ------------------------------------------------------------------------------------------ | --------------- | ----------- |
| E17-S01 | [Command Bar Implementation](./stories/story-e17-s01-command-bar-implementation/README.md) | Week 15 Day 1-3 | Not Started |
| E17-S02 | [Command Bar Navigation](./stories/story-e17-s02-command-bar-navigation/README.md)         | Week 15 Day 3-4 | Not Started |

## Technical Notes

- Consider using `cmdk` library (https://cmdk.paco.me/) or building a custom solution
- Fuzzy search should work across entity types (threads, tasks, projects, repositories)
- Recent history stored in localStorage (last 10 accessed items)
- Keyboard-first design: arrow keys for navigation, Enter to select, Escape to close
