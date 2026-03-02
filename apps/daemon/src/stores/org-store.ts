import { eq, and } from "drizzle-orm";
import { organizations, orgMemberships, type Database, type Organization, type OrgMembership } from "@fennec/db";

export interface OrgStore {
  createOrg(data: { name: string; slug: string }): Promise<Organization>;
  getOrgById(id: string): Promise<Organization | null>;
  getOrgBySlug(slug: string): Promise<Organization | null>;
  listOrgs(): Promise<Organization[]>;
  updateOrg(id: string, data: { name?: string; slug?: string }): Promise<Organization | null>;
  deleteOrg(id: string): Promise<boolean>;
  addMember(data: { userId: string; orgId: string; role?: "owner" | "admin" | "developer" | "viewer" }): Promise<OrgMembership>;
  removeMember(userId: string, orgId: string): Promise<boolean>;
  getMembership(userId: string, orgId: string): Promise<OrgMembership | null>;
  listMembers(orgId: string): Promise<OrgMembership[]>;
  listUserOrgs(userId: string): Promise<OrgMembership[]>;
  updateMemberRole(userId: string, orgId: string, role: "owner" | "admin" | "developer" | "viewer"): Promise<OrgMembership | null>;
}

export class DrizzleOrgStore implements OrgStore {
  constructor(private db: Database) {}

  async createOrg(data: { name: string; slug: string }): Promise<Organization> {
    const rows = await this.db
      .insert(organizations)
      .values({ name: data.name, slug: data.slug })
      .returning();
    return rows[0]!;
  }

  async getOrgById(id: string): Promise<Organization | null> {
    const rows = await this.db.select().from(organizations).where(eq(organizations.id, id));
    return rows[0] ?? null;
  }

  async getOrgBySlug(slug: string): Promise<Organization | null> {
    const rows = await this.db.select().from(organizations).where(eq(organizations.slug, slug));
    return rows[0] ?? null;
  }

  async listOrgs(): Promise<Organization[]> {
    return this.db.select().from(organizations);
  }

  async updateOrg(id: string, data: { name?: string; slug?: string }): Promise<Organization | null> {
    const setData: Record<string, unknown> = { updatedAt: new Date() };
    if (data.name !== undefined) setData["name"] = data.name;
    if (data.slug !== undefined) setData["slug"] = data.slug;
    const rows = await this.db
      .update(organizations)
      .set(setData)
      .where(eq(organizations.id, id))
      .returning();
    return rows[0] ?? null;
  }

  async deleteOrg(id: string): Promise<boolean> {
    const rows = await this.db.delete(organizations).where(eq(organizations.id, id)).returning({ id: organizations.id });
    return rows.length > 0;
  }

  async addMember(data: { userId: string; orgId: string; role?: "owner" | "admin" | "developer" | "viewer" }): Promise<OrgMembership> {
    const rows = await this.db
      .insert(orgMemberships)
      .values({
        userId: data.userId,
        orgId: data.orgId,
        role: data.role ?? "developer",
      })
      .returning();
    return rows[0]!;
  }

  async removeMember(userId: string, orgId: string): Promise<boolean> {
    const rows = await this.db
      .delete(orgMemberships)
      .where(and(eq(orgMemberships.userId, userId), eq(orgMemberships.orgId, orgId)))
      .returning({ id: orgMemberships.id });
    return rows.length > 0;
  }

  async getMembership(userId: string, orgId: string): Promise<OrgMembership | null> {
    const rows = await this.db
      .select()
      .from(orgMemberships)
      .where(and(eq(orgMemberships.userId, userId), eq(orgMemberships.orgId, orgId)));
    return rows[0] ?? null;
  }

  async listMembers(orgId: string): Promise<OrgMembership[]> {
    return this.db.select().from(orgMemberships).where(eq(orgMemberships.orgId, orgId));
  }

  async listUserOrgs(userId: string): Promise<OrgMembership[]> {
    return this.db.select().from(orgMemberships).where(eq(orgMemberships.userId, userId));
  }

  async updateMemberRole(
    userId: string,
    orgId: string,
    role: "owner" | "admin" | "developer" | "viewer",
  ): Promise<OrgMembership | null> {
    const rows = await this.db
      .update(orgMemberships)
      .set({ role })
      .where(and(eq(orgMemberships.userId, userId), eq(orgMemberships.orgId, orgId)))
      .returning();
    return rows[0] ?? null;
  }
}
