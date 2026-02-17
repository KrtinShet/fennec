export interface Persona {
  id: string;
  workspaceId: string;
  name: string;
  avatar: string;
  role: string;
  instructions: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}
