export type {
  WorkspaceTemplate,
  TemplateProject,
  TemplateSkill,
  TemplatePersona,
} from "./types";

import { soloDeveloperTemplate } from "./templates/solo-developer";
import { teamProjectTemplate } from "./templates/team-project";
import { openSourceTemplate } from "./templates/open-source";
import type { WorkspaceTemplate } from "./types";

const templates: WorkspaceTemplate[] = [
  soloDeveloperTemplate,
  teamProjectTemplate,
  openSourceTemplate,
];

const templateMap = new Map(templates.map((t) => [t.id, t]));

export function getTemplates(): WorkspaceTemplate[] {
  return templates;
}

export function getTemplate(id: string): WorkspaceTemplate | undefined {
  return templateMap.get(id);
}
