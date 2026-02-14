# E12-S03: Session Push Command

## Description

Implement the `fennec session push` command that syncs local work back to the cloud. This involves detecting the active session from the manifest, committing and pushing git changes, uploading new transcript entries, and releasing the session lock.

## Sprint

SPR-06 (Week 11 Day 4-5)

## Dependencies

E12-S01 (lock API), E12-S02 (pull must create manifest), E12-S05 (transcript sync API).

## Deliverables

- Push subcommand in `apps/cli/src/commands/session.ts`
- Git push of local changes
- Transcript diff and sync upload
- Lock release

## Files Modified/Created

- `apps/cli/src/commands/session.ts` (add push subcommand)
- `apps/cli/src/lib/session.ts` (push helpers)
- `apps/cli/src/lib/transcript.ts` (diff logic)
