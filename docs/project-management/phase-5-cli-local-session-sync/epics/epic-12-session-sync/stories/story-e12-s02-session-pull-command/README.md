# E12-S02: Session Pull Command

## Description

Implement the `fennec session pull <thread-id>` command that downloads a cloud agent session to the local machine. This involves acquiring a session lock, fetching session metadata, cloning/checking out the branch, converting the transcript to Claude Code's .jsonl format, and writing a local manifest. After pull, the user can immediately run `claude --resume <sessionId>`.

## Sprint

SPR-06 (Week 11 Day 2-4)

## Dependencies

E12-S01 (lock API must exist), E11-S01 (CLI auth and client).

## Deliverables

- `apps/cli/src/commands/session.ts` with pull subcommand
- Local session directory at `~/.fennec/sessions/<thread-id>/`
- Git clone/checkout of thread branch
- Transcript conversion to `.jsonl` format
- Session manifest file

## Files Modified/Created

- `apps/cli/src/commands/session.ts`
- `apps/cli/src/lib/session.ts` (session helpers)
- `apps/cli/src/lib/git.ts` (git operations)
- `apps/cli/src/lib/transcript.ts` (message-to-jsonl conversion)
