export interface Version {
  id: string;
  number: string; // "v1", "v2", "v3"
  timestamp: string;
  description: string;
  author: string; // agent name
  filesChanged: number;
  linesAdded: number;
  linesRemoved: number;
  previewUrl?: string;
  status: "deployed" | "building" | "failed" | "pending";
}
