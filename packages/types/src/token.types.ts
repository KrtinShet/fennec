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
  | "daemon:write"
  | "daemon:execute"
  | "cli:read"
  | "cli:write"
  | "cli:execute"
  | "admin:*";

export interface TokenPayload {
  sub: string;
  iss: "fennec";
  aud: string;
  iat: number;
  exp: number;
  jti: string;
  scope: TokenScope[];
  wid?: string;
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
