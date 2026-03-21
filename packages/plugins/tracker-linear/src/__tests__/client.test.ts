import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { LinearClient } from "../client.js";

const mockFetch = vi.fn();

describe("LinearClient", () => {
  let client: LinearClient;

  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetch);
    client = new LinearClient("lin_api_test123");
    mockFetch.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function mockSuccess<T>(data: T): void {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data }),
    });
  }

  function mockGraphQLError(message: string): void {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: null, errors: [{ message }] }),
    });
  }

  function mockHttpError(status: number): void {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status,
    });
  }

  // ---- createIssue ----

  it("creates an issue and returns id, identifier, url", async () => {
    mockSuccess({
      issueCreate: {
        issue: { id: "abc-123", identifier: "FEN-42", url: "https://linear.app/team/issue/FEN-42" },
      },
    });

    const result = await client.createIssue({
      title: "Test issue",
      description: "A description",
      teamId: "team-1",
    });

    expect(result).toEqual({
      id: "abc-123",
      identifier: "FEN-42",
      url: "https://linear.app/team/issue/FEN-42",
    });

    expect(mockFetch).toHaveBeenCalledOnce();
    const [url, options] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.linear.app/graphql");
    expect(options.method).toBe("POST");
    expect((options.headers as Record<string, string>)["Authorization"]).toBe("lin_api_test123");

    const body = JSON.parse(options.body as string) as { query: string; variables: Record<string, unknown> };
    expect(body.query).toContain("issueCreate");
    expect(body.variables).toEqual({
      input: { title: "Test issue", description: "A description", teamId: "team-1" },
    });
  });

  // ---- getIssue ----

  it("fetches an issue by ID", async () => {
    const issue = {
      id: "abc-123",
      identifier: "FEN-42",
      title: "Test issue",
      description: "desc",
      priority: 2,
      state: { id: "state-1", name: "In Progress" },
      team: { id: "team-1", name: "Engineering" },
      url: "https://linear.app/team/issue/FEN-42",
      labels: { nodes: [{ id: "lbl-1", name: "bug" }] },
    };
    mockSuccess({ issue });

    const result = await client.getIssue("abc-123");

    expect(result.id).toBe("abc-123");
    expect(result.title).toBe("Test issue");
    expect(result.state.name).toBe("In Progress");
    expect(result.labels.nodes).toHaveLength(1);
  });

  // ---- updateIssue ----

  it("updates an issue with partial input", async () => {
    mockSuccess({ issueUpdate: { issue: { id: "abc-123" } } });

    await client.updateIssue("abc-123", { title: "Updated title", priority: 1 });

    const body = JSON.parse(
      (mockFetch.mock.calls[0] as [string, RequestInit])[1].body as string,
    ) as { variables: { id: string; input: Record<string, unknown> } };
    expect(body.variables.id).toBe("abc-123");
    expect(body.variables.input).toEqual({ title: "Updated title", priority: 1 });
  });

  // ---- searchIssues ----

  it("searches issues with a query string", async () => {
    mockSuccess({
      searchIssues: {
        nodes: [
          {
            id: "iss-1",
            identifier: "FEN-1",
            title: "First",
            description: null,
            priority: 3,
            state: { id: "s1", name: "Todo" },
            team: { id: "t1", name: "Eng" },
            url: "https://linear.app/1",
            labels: { nodes: [] },
          },
        ],
      },
    });

    const results = await client.searchIssues("authentication");

    expect(results).toHaveLength(1);
    expect(results[0]?.title).toBe("First");
  });

  // ---- getTeams ----

  it("fetches all teams", async () => {
    mockSuccess({
      teams: {
        nodes: [
          { id: "t1", name: "Engineering", key: "ENG" },
          { id: "t2", name: "Design", key: "DES" },
        ],
      },
    });

    const teams = await client.getTeams();

    expect(teams).toHaveLength(2);
    expect(teams[0]?.key).toBe("ENG");
  });

  // ---- getStates ----

  it("fetches workflow states for a team", async () => {
    mockSuccess({
      workflowStates: {
        nodes: [
          { id: "ws-1", name: "Backlog", type: "backlog" },
          { id: "ws-2", name: "In Progress", type: "started" },
          { id: "ws-3", name: "Done", type: "completed" },
        ],
      },
    });

    const states = await client.getStates("team-1");

    expect(states).toHaveLength(3);
    expect(states[1]?.name).toBe("In Progress");
  });

  // ---- addComment ----

  it("adds a comment to an issue", async () => {
    mockSuccess({ commentCreate: { comment: { id: "cmt-1" } } });

    await client.addComment("abc-123", "This is a comment");

    const body = JSON.parse(
      (mockFetch.mock.calls[0] as [string, RequestInit])[1].body as string,
    ) as { variables: { issueId: string; body: string } };
    expect(body.variables.issueId).toBe("abc-123");
    expect(body.variables.body).toBe("This is a comment");
  });

  // ---- Error handling ----

  it("throws on HTTP error", async () => {
    mockHttpError(401);

    await expect(client.getIssue("abc")).rejects.toThrow("Linear API error: 401");
  });

  it("throws on GraphQL error", async () => {
    mockGraphQLError("Issue not found");

    await expect(client.getIssue("abc")).rejects.toThrow(
      "Linear GraphQL error: Issue not found",
    );
  });

  // ---- Authorization header ----

  it("sends API key in Authorization header", async () => {
    mockSuccess({ teams: { nodes: [] } });

    await client.getTeams();

    const headers = (mockFetch.mock.calls[0] as [string, RequestInit])[1]
      .headers as Record<string, string>;
    expect(headers["Authorization"]).toBe("lin_api_test123");
  });
});
