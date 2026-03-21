/** Linear API issue representation */
export interface LinearIssue {
  id: string;
  identifier: string;
  title: string;
  description: string | null;
  priority: number;
  state: { id: string; name: string };
  team: { id: string; name: string };
  url: string;
  labels: { nodes: Array<{ id: string; name: string }> };
}

/** Linear API team representation */
export interface LinearTeam {
  id: string;
  name: string;
  key: string;
}

/** Linear workflow state representation */
export interface LinearWorkflowState {
  id: string;
  name: string;
  type: string;
}

/** Linear issue creation input */
export interface LinearIssueCreateInput {
  title: string;
  description?: string;
  teamId: string;
  priority?: number;
  labelIds?: string[];
}

/** Linear issue update input */
export interface LinearIssueUpdateInput {
  title?: string;
  description?: string;
  stateId?: string;
  priority?: number;
}

/** Linear GraphQL response wrapper */
export interface LinearGraphQLResponse<T> {
  data: T;
  errors?: Array<{ message: string }>;
}
