export type CredentialType = "api_key" | "oauth" | "platform";
export type CredentialStatus = "valid" | "invalid" | "untested";

export interface Credential {
  id: string;
  workspaceId: string;
  provider: string;
  type: CredentialType;
  encryptedValue: string | null;
  status: CredentialStatus;
  lastValidatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
