import { createAuth } from "@fennec/auth";
import { createDb } from "@fennec/db";

const db = createDb(process.env.DATABASE_URL!);

export const auth = createAuth(db);
