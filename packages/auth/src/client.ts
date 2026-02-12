import { createAuthClient } from "better-auth/react";

export function createFennecAuthClient(baseURL?: string) {
  return createAuthClient({
    baseURL: baseURL ?? "",
  });
}

export type AuthClient = ReturnType<typeof createFennecAuthClient>;
