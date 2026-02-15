export interface ExtendedRepository {
  id: string;
  project_id: string;
  project_name: string;
  workspace_id: string;
  url: string;
  owner: string | null;
  name: string;
  default_branch: string;
  label: string;
  languages: string[];
  last_commit: string | null;
  last_commit_at: string | null;
  status: "active" | "inactive";
}
