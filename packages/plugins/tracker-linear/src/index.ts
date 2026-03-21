import type {
  PluginManifest,
  PluginModule,
  TrackerPlugin,
  TrackerIssue,
  TrackerFilter,
} from "@fennec/core";
import { LinearClient } from "./client.js";
import {
  toTrackerIssue,
  toLinearStateName,
  toLinearPriority,
  toLinearSearchParams,
} from "./mapper.js";

export interface LinearPluginConfig {
  /** Linear API key */
  apiKey: string;
  /** Default team ID for issue operations */
  teamId?: string;
}

export const manifest: PluginManifest = {
  name: "tracker-linear",
  slot: "tracker",
  version: "0.1.0",
};

export function create(config: unknown): TrackerPlugin {
  const opts = config as LinearPluginConfig;
  if (!opts.apiKey) {
    throw new Error("tracker-linear: apiKey is required");
  }
  const client = new LinearClient(opts.apiKey);
  const teamId = opts.teamId;

  // Cache workflow states per team to avoid repeated lookups
  const stateCache = new Map<
    string,
    Array<{ id: string; name: string; type: string }>
  >();

  async function getStatesForTeam(
    tid: string,
  ): Promise<Array<{ id: string; name: string; type: string }>> {
    const cached = stateCache.get(tid);
    if (cached) return cached;
    const states = await client.getStates(tid);
    stateCache.set(tid, states);
    return states;
  }

  async function resolveStateId(
    tid: string,
    fennecStatus: string,
  ): Promise<string | undefined> {
    const states = await getStatesForTeam(tid);
    const targetName = toLinearStateName(fennecStatus);
    const match = states.find(
      (s) => s.name.toLowerCase() === targetName.toLowerCase(),
    );
    return match?.id;
  }

  return {
    async getIssue(issueId: string): Promise<TrackerIssue> {
      const issue = await client.getIssue(issueId);
      return toTrackerIssue(issue);
    },

    async listIssues(filter?: TrackerFilter): Promise<TrackerIssue[]> {
      const params = toLinearSearchParams(filter ?? {});
      const issues = await client.searchIssues(params.query, teamId);
      return issues.map(toTrackerIssue);
    },

    async updateIssue(
      issueId: string,
      update: Partial<TrackerIssue>,
    ): Promise<void> {
      const input: Record<string, unknown> = {};

      if (update.title !== undefined) {
        input["title"] = update.title;
      }

      if (update.description !== undefined) {
        input["description"] = update.description;
      }

      if (update.priority !== undefined) {
        input["priority"] = toLinearPriority(update.priority);
      }

      if (update.status !== undefined) {
        // Resolve the state ID from the team's workflow states.
        // We need the issue's team to look up states.
        const issue = await client.getIssue(issueId);
        const stateId = await resolveStateId(issue.team.id, update.status);
        if (stateId) {
          input["stateId"] = stateId;
        }
      }

      if (Object.keys(input).length > 0) {
        await client.updateIssue(issueId, input);
      }
    },
  };
}

const plugin: PluginModule<TrackerPlugin> = { manifest, create };
export default plugin;

// Re-export for consumers
export { LinearClient } from "./client.js";
export {
  toLinearPriority,
  fromLinearPriority,
  toLinearStateName,
  fromLinearStateName,
  toTrackerIssue,
} from "./mapper.js";
