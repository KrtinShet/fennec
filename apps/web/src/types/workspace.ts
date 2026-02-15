import type { Workspace } from "@/contexts/workspace-context";

export interface ExtendedWorkspace extends Workspace {
  accent: string;
  type: "service_client" | "product" | "solo";
}
