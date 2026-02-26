# Chorus Sync

Sync project status with Chorus AI-DLC platform. Updates task statuses, checks for new assignments, and reports progress.

## Steps

1. **Check connection**: Verify Chorus MCP tools are available. If not, warn that CHORUS_URL may be misconfigured (should be http://localhost:3000).

2. **Get project**: Call `chorus_get_project` for Fennec v3 (UUID: f3e78bb5-67ba-4960-818c-9540437ee986).

3. **List tasks**: Call `chorus_list_tasks` to get all Chorus tasks for the project.

4. **Compare with git**: Check recent commits and current build status. Identify which Chorus tasks have been completed based on the code state.

5. **Update statuses**: For each completed task, call `chorus_submit_for_verify` if the task is still in "open" or "in_progress" status.

6. **Check notifications**: Call `chorus_get_notifications` and report any unread notifications.

7. **Check assignments**: Call `chorus_get_my_assignments` to see if there are new tasks assigned to this agent.

8. **Report**: Summary table of Chorus tasks and their statuses:
   | Task | Chorus Status | Code Status | Action Needed |
