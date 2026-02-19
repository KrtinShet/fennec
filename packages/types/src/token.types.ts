export type TokenType = "session" | "cli" | "daemon" | "webhook";

export type TokenScope =
  | "user:read"
  | "user:write"
  | "workspace:read"
  | "workspace:write"
  | "workspace:admin"
  | "project:read"
  | "project:write"
  | "thread:read"
  | "thread:write"
  | "task:read"
  | "task:write"
  | "daemon:write"
  | "daemon:execute"
  | "cli:read"
  | "cli:write"
  | "cli:execute"
  | "admin:*";

export type WorkspaceRole = "owner" | "admin" | "member" | "viewer";

/** Maps workspace roles to their granted scopes */
export const ROLE_SCOPES: Record<WorkspaceRole, TokenScope[]> = {
  owner: [
    "workspace:read",
    "workspace:write",
    "workspace:admin",
    "project:read",
    "project:write",
    "thread:read",
    "thread:write",
    "task:read",
    "task:write",
  ],
  admin: [
    "workspace:read",
    "workspace:write",
    "project:read",
    "project:write",
    "thread:read",
    "thread:write",
    "task:read",
    "task:write",
  ],
  member: [
    "workspace:read",
    "project:read",
    "project:write",
    "thread:read",
    "thread:write",
    "task:read",
    "task:write",
  ],
  viewer: ["workspace:read", "project:read", "thread:read", "task:read"],
};

export interface TokenPayload {
  sub: string;
  iss: "fennec";
  aud: string;
  iat: number;
  exp: number;
  jti: string;
  scope: TokenScope[];
  wid?: string;
  eid?: string;
  typ: TokenType;
}

export interface IssuedToken {
  token: string;
  jwt: string;
  expiresAt: Date;
}

export interface TokenMetadata {
  id: string;
  userId: string;
  workspaceId: string | null;
  type: TokenType;
  scopes: string[];
  expiresAt: Date;
  revokedAt: Date | null;
  lastUsedAt: Date | null;
  createdAt: Date;
}
