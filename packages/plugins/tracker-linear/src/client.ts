import type {
  LinearIssue,
  LinearIssueCreateInput,
  LinearIssueUpdateInput,
  LinearTeam,
  LinearWorkflowState,
  LinearGraphQLResponse,
} from "./types.js";

const LINEAR_API = "https://api.linear.app/graphql";

export class LinearClient {
  constructor(private readonly apiKey: string) {}

  private async query<T>(
    gql: string,
    variables?: Record<string, unknown>,
  ): Promise<T> {
    const response = await fetch(LINEAR_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: this.apiKey,
      },
      body: JSON.stringify({ query: gql, variables }),
    });

    if (!response.ok) {
      throw new Error(`Linear API error: ${String(response.status)}`);
    }

    const data = (await response.json()) as LinearGraphQLResponse<T>;
    if (data.errors?.length) {
      throw new Error(
        `Linear GraphQL error: ${data.errors[0]?.message ?? "Unknown error"}`,
      );
    }
    return data.data;
  }

  async createIssue(
    input: LinearIssueCreateInput,
  ): Promise<{ id: string; identifier: string; url: string }> {
    const result = await this.query<{
      issueCreate: {
        issue: { id: string; identifier: string; url: string };
      };
    }>(
      `
      mutation($input: IssueCreateInput!) {
        issueCreate(input: $input) {
          issue { id identifier url }
        }
      }
    `,
      { input },
    );
    return result.issueCreate.issue;
  }

  async updateIssue(
    id: string,
    input: LinearIssueUpdateInput,
  ): Promise<void> {
    await this.query(
      `
      mutation($id: String!, $input: IssueUpdateInput!) {
        issueUpdate(id: $id, input: $input) {
          issue { id }
        }
      }
    `,
      { id, input },
    );
  }

  async getIssue(id: string): Promise<LinearIssue> {
    const result = await this.query<{ issue: LinearIssue }>(
      `
      query($id: String!) {
        issue(id: $id) {
          id identifier title description priority
          state { id name }
          team { id name }
          url
          labels { nodes { id name } }
        }
      }
    `,
      { id },
    );
    return result.issue;
  }

  async searchIssues(
    searchQuery: string,
    teamId?: string,
  ): Promise<LinearIssue[]> {
    const filter = teamId
      ? `filter: { team: { id: { eq: $teamId } } }`
      : "";
    const vars: Record<string, unknown> = { query: searchQuery };
    if (teamId) {
      vars["teamId"] = teamId;
    }

    const teamParam = teamId ? ", $teamId: String" : "";

    const result = await this.query<{
      searchIssues: { nodes: LinearIssue[] };
    }>(
      `
      query($query: String!${teamParam}) {
        searchIssues(query: $query${filter ? `, ${filter}` : ""}) {
          nodes {
            id identifier title description priority
            state { id name }
            team { id name }
            url
            labels { nodes { id name } }
          }
        }
      }
    `,
      vars,
    );
    return result.searchIssues.nodes;
  }

  async getTeams(): Promise<LinearTeam[]> {
    const result = await this.query<{
      teams: { nodes: LinearTeam[] };
    }>(`
      query { teams { nodes { id name key } } }
    `);
    return result.teams.nodes;
  }

  async getStates(teamId: string): Promise<LinearWorkflowState[]> {
    const result = await this.query<{
      workflowStates: { nodes: LinearWorkflowState[] };
    }>(
      `
      query($teamId: String!) {
        workflowStates(filter: { team: { id: { eq: $teamId } } }) {
          nodes { id name type }
        }
      }
    `,
      { teamId },
    );
    return result.workflowStates.nodes;
  }

  async addComment(issueId: string, body: string): Promise<void> {
    await this.query(
      `
      mutation($issueId: String!, $body: String!) {
        commentCreate(input: { issueId: $issueId, body: $body }) {
          comment { id }
        }
      }
    `,
      { issueId, body },
    );
  }
}
