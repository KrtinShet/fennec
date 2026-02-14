# E12-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Push syncs git changes to remote

- [ ] After push, `git push` has delivered local commits to the remote branch
- [ ] The remote branch contains all code changes made during the local session
- [ ] Push handles merge conflicts with actionable guidance

### AC2: Push uploads new transcript entries

- [ ] New messages created during local session appear in the cloud thread
- [ ] Messages are correctly attributed with source="local"
- [ ] Duplicate messages are not created on repeated push

### AC3: Push releases the session lock

- [ ] After push, thread.lockedBy is null
- [ ] Cloud agent can resume working on the thread after push
- [ ] Queue processor can dispatch to the thread after push

### AC4: Push updates local manifest

- [ ] Manifest reflects the new sync state after push
- [ ] lastSyncedCommit matches the current HEAD
- [ ] Subsequent status checks show clean sync state
