import { eq, and, gt, isNull } from "drizzle-orm";
import { invites, type Database } from "@fennec/db";

export type Invite = typeof invites.$inferSelect;

export interface InviteStore {
  createInvite(data: {
    orgId: string;
    email: string;
    role: string;
    invitedBy: string;
    token: string;
    expiresAt: Date;
  }): Promise<Invite>;
  getInviteByToken(token: string): Promise<Invite | null>;
  acceptInvite(token: string): Promise<Invite | null>;
  listInvites(orgId: string): Promise<Invite[]>;
  deleteInvite(id: string): Promise<boolean>;
}

export class DrizzleInviteStore implements InviteStore {
  constructor(private db: Database) {}

  async createInvite(data: {
    orgId: string;
    email: string;
    role: string;
    invitedBy: string;
    token: string;
    expiresAt: Date;
  }): Promise<Invite> {
    const rows = await this.db
      .insert(invites)
      .values({
        orgId: data.orgId,
        email: data.email,
        role: data.role as "owner" | "admin" | "developer" | "viewer",
        invitedBy: data.invitedBy,
        token: data.token,
        expiresAt: data.expiresAt,
      })
      .returning();
    return rows[0]!;
  }

  async getInviteByToken(token: string): Promise<Invite | null> {
    const rows = await this.db
      .select()
      .from(invites)
      .where(
        and(
          eq(invites.token, token),
          gt(invites.expiresAt, new Date()),
          isNull(invites.acceptedAt),
        ),
      );
    return rows[0] ?? null;
  }

  async acceptInvite(token: string): Promise<Invite | null> {
    const rows = await this.db
      .update(invites)
      .set({ acceptedAt: new Date() })
      .where(
        and(
          eq(invites.token, token),
          gt(invites.expiresAt, new Date()),
          isNull(invites.acceptedAt),
        ),
      )
      .returning();
    return rows[0] ?? null;
  }

  async listInvites(orgId: string): Promise<Invite[]> {
    return this.db
      .select()
      .from(invites)
      .where(eq(invites.orgId, orgId));
  }

  async deleteInvite(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(invites)
      .where(eq(invites.id, id))
      .returning({ id: invites.id });
    return rows.length > 0;
  }
}
