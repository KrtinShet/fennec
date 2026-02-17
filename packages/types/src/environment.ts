export interface EnvironmentVariable {
  id: string;
  repositoryId: string;
  key: string;
  encryptedValue: string;
  isSecret: boolean;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}
