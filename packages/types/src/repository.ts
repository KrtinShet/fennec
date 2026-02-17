export interface Repository {
  id: string;
  projectId: string;
  url: string;
  owner: string | null;
  name: string;
  defaultBranch: string | null;
  label: string | null;
  languages: string[] | null;
  lastCommit: string | null;
  lastCommitAt: Date | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}
