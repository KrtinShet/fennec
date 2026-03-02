import { eq } from "drizzle-orm";
import { users, apiKeys, sessions, type Database, type User, type ApiKey, type Session } from "@fennec/db";

export interface UserStore {
  createUser(data: { email: string; name?: string; passwordHash?: string }): Promise<User>;
  getUserById(id: string): Promise<User | null>;
  getUserByEmail(email: string): Promise<User | null>;
  getUserByApiKeyHash(keyHash: string): Promise<(User & { apiKeyOrgId: string }) | null>;
  updateUser(id: string, data: { email?: string; name?: string; passwordHash?: string }): Promise<User | null>;
  deleteUser(id: string): Promise<boolean>;
  createApiKey(data: { userId: string; orgId: string; keyHash: string; label?: string }): Promise<ApiKey>;
  listApiKeys(userId: string): Promise<ApiKey[]>;
  deleteApiKey(id: string): Promise<boolean>;
  updateApiKeyLastUsed(id: string): Promise<void>;
  createSession(data: { userId: string; orgId: string; token: string; expiresAt: Date }): Promise<Session>;
  getSessionByToken(token: string): Promise<Session | null>;
  deleteSession(id: string): Promise<boolean>;
  deleteExpiredSessions(): Promise<number>;
}

export class DrizzleUserStore implements UserStore {
  constructor(private db: Database) {}

  async createUser(data: { email: string; name?: string; passwordHash?: string }): Promise<User> {
    const rows = await this.db
      .insert(users)
      .values({
        email: data.email,
        name: data.name ?? null,
        passwordHash: data.passwordHash ?? null,
      })
      .returning();
    return rows[0]!;
  }

  async getUserById(id: string): Promise<User | null> {
    const rows = await this.db.select().from(users).where(eq(users.id, id));
    return rows[0] ?? null;
  }

  async getUserByEmail(email: string): Promise<User | null> {
    const rows = await this.db.select().from(users).where(eq(users.email, email));
    return rows[0] ?? null;
  }

  async getUserByApiKeyHash(keyHash: string): Promise<(User & { apiKeyOrgId: string }) | null> {
    const rows = await this.db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        passwordHash: users.passwordHash,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
        apiKeyOrgId: apiKeys.orgId,
      })
      .from(apiKeys)
      .innerJoin(users, eq(apiKeys.userId, users.id))
      .where(eq(apiKeys.keyHash, keyHash));
    return rows[0] ?? null;
  }

  async updateUser(id: string, data: { email?: string; name?: string; passwordHash?: string }): Promise<User | null> {
    const setData: Record<string, unknown> = { updatedAt: new Date() };
    if (data.email !== undefined) setData["email"] = data.email;
    if (data.name !== undefined) setData["name"] = data.name;
    if (data.passwordHash !== undefined) setData["passwordHash"] = data.passwordHash;
    const rows = await this.db
      .update(users)
      .set(setData)
      .where(eq(users.id, id))
      .returning();
    return rows[0] ?? null;
  }

  async deleteUser(id: string): Promise<boolean> {
    const rows = await this.db.delete(users).where(eq(users.id, id)).returning({ id: users.id });
    return rows.length > 0;
  }

  async createApiKey(data: { userId: string; orgId: string; keyHash: string; label?: string }): Promise<ApiKey> {
    const rows = await this.db
      .insert(apiKeys)
      .values({
        userId: data.userId,
        orgId: data.orgId,
        keyHash: data.keyHash,
        label: data.label ?? null,
      })
      .returning();
    return rows[0]!;
  }

  async listApiKeys(userId: string): Promise<ApiKey[]> {
    return this.db.select().from(apiKeys).where(eq(apiKeys.userId, userId));
  }

  async deleteApiKey(id: string): Promise<boolean> {
    const rows = await this.db.delete(apiKeys).where(eq(apiKeys.id, id)).returning({ id: apiKeys.id });
    return rows.length > 0;
  }

  async updateApiKeyLastUsed(id: string): Promise<void> {
    await this.db
      .update(apiKeys)
      .set({ lastUsedAt: new Date() })
      .where(eq(apiKeys.id, id));
  }

  async createSession(data: { userId: string; orgId: string; token: string; expiresAt: Date }): Promise<Session> {
    const rows = await this.db
      .insert(sessions)
      .values({
        userId: data.userId,
        orgId: data.orgId,
        token: data.token,
        expiresAt: data.expiresAt,
      })
      .returning();
    return rows[0]!;
  }

  async getSessionByToken(token: string): Promise<Session | null> {
    const rows = await this.db.select().from(sessions).where(eq(sessions.token, token));
    return rows[0] ?? null;
  }

  async deleteSession(id: string): Promise<boolean> {
    const rows = await this.db.delete(sessions).where(eq(sessions.id, id)).returning({ id: sessions.id });
    return rows.length > 0;
  }

  async deleteExpiredSessions(): Promise<number> {
    const { lt } = await import("drizzle-orm");
    const rows = await this.db
      .delete(sessions)
      .where(lt(sessions.expiresAt, new Date()))
      .returning({ id: sessions.id });
    return rows.length;
  }
}
