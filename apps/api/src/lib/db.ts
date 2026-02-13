import { createDb, type DB } from "@fennec/db";

let _db: DB | null = null;

export function getDb(): DB {
  if (!_db) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error("DATABASE_URL environment variable is not set");
    }
    _db = createDb(url);
  }
  return _db;
}

export type { DB };
