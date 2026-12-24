import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { env } from "@/env";

type GlobalForDb = typeof globalThis & {
  pgClient?: ReturnType<typeof postgres>;
};

const globalForDb = globalThis as GlobalForDb;

// prepare: false es obligatorio para Supabase Transaction Pooler (PgBouncer / Supavisor)
const client = globalForDb.pgClient ?? postgres(env.DATABASE_URL, { prepare: false });

if (env.NODE_ENV !== "production") {
  globalForDb.pgClient = client;
}

export const db = drizzle(client, { schema });
