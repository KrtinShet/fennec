export type IntegrationStatus = "active" | "inactive" | "error";

export interface Integration {
  id: string;
  workspaceId: string;
  type: string;
  name: string;
  config: Record<string, unknown>;
  status: IntegrationStatus;
  lastError: string | null;
  lastUsedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IntegrationNotification {
  id: string;
  integrationId: string;
  event: string;
  channel: string | null;
  enabled: boolean;
  createdAt: Date;
}
