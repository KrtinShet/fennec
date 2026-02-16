import type { FennecContext } from "./types.js";

export function getContext(): FennecContext {
  const token = process.env.FENNEC_TOKEN;
  if (!token) {
    throw new Error("FENNEC_TOKEN environment variable is required");
  }

  const apiUrl = process.env.FENNEC_API_URL || "http://localhost:3001/api";

  return {
    token,
    apiUrl,
    workspaceId: process.env.FENNEC_WORKSPACE_ID || "",
    projectId: process.env.FENNEC_PROJECT_ID,
    threadId: process.env.FENNEC_THREAD_ID,
  };
}
