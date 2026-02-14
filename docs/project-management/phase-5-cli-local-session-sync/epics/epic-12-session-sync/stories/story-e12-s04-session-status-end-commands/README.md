# E12-S04: Session Status & End Commands

## Description

Implement `fennec session status` to show the full sync state of a locally checked-out session, and `fennec session end` to push changes and close the local session. Also handle edge cases like pulling while already pulled, push with merge conflicts, and stale lock warnings.

## Sprint

SPR-06 (Week 12 Day 1-2)

## Dependencies

E12-S02 (pull creates manifest), E12-S03 (push logic).

## Deliverables

- Status subcommand showing local and remote state
- End subcommand (push + status transition)
- Edge case handling for common error scenarios

## Files Modified/Created

- `apps/cli/src/commands/session.ts` (add status, end subcommands)
- `apps/cli/src/lib/session.ts` (status computation helpers)
