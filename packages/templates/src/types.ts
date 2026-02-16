export interface WorkspaceTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  projects: TemplateProject[];
  skills: TemplateSkill[];
  personas: TemplatePersona[];
  settings: Record<string, unknown>;
}

export interface TemplateProject {
  name: string;
  description: string;
}

export interface TemplateSkill {
  name: string;
  slug: string;
  type: "instruction" | "rule" | "template";
  content: string;
}

export interface TemplatePersona {
  name: string;
  role: string;
  avatar: string;
  instructions: string;
}
