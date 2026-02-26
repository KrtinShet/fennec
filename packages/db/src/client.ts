import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.js";

export type Database = ReturnType<typeof createDatabase>;

export interface DatabaseConfig {
  connectionString: string;
  max?: number;
}

export function createDatabase(config: DatabaseConfig) {
  const client = postgres(config.connectionString, {
    max: config.max ?? 10,
  });

  return drizzle(client, { schema });
}

export function createMigrationClient(connectionString: string) {
  return postgres(connectionString, { max: 1 });
}
