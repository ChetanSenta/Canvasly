import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * Lazy Postgres client (Neon/Supabase/local Postgres via postgres.js).
 *
 * Imports must not connect at module load: `next build` evaluates route
 * modules without a database. The proxy creates the pool on first query.
 */

export type Database = PostgresJsDatabase<typeof schema>;

let instance: Database | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

function createDatabase(): Database {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local and add your Postgres/Neon connection string."
    );
  }
  const client = postgres(url, {
    max: 5,
    prepare: false, // required behind Neon/PgBouncer transaction pooling
    idle_timeout: 20,
    connect_timeout: 10,
  });
  return drizzle(client, { schema });
}

export function getDb(): Database {
  if (!instance) instance = createDatabase();
  return instance;
}

/** Lazy proxy so importing the module never opens a connection. */
export const db = new Proxy({} as Database, {
  get(_target, property) {
    const real = getDb();
    const value = Reflect.get(real, property);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export { schema };
