export type SkillType = "instruction" | "rule" | "template";

export interface Skill {
  id: string;
  workspaceId: string;
  projectId: string | null;
  name: string;
  slug: string;
  type: SkillType;
  content: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}
