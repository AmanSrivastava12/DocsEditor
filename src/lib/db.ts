import { mkdirSync } from "node:fs";
import path from "node:path";
import { SCHEMA_SQL, SEED_SQL } from "./schema";

export interface Database {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

/** Hosted Postgres, used whenever DATABASE_URL is set. */
async function connectPostgres(url: string): Promise<Database> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: url, max: 5 });
  pool.on("error", (error) => console.error("Idle Postgres client error", error));
  // A multi-statement query is one implicit transaction, so the advisory lock in
  // SCHEMA_SQL stops concurrent cold starts from racing on CREATE TABLE.
  await pool.query(SCHEMA_SQL);
  await pool.query(SEED_SQL);
  return { query: async (sql, params) => (await pool.query(sql, params)).rows };
}

/** Embedded Postgres for local development and tests. No directory means in-memory. */
export async function connectEmbedded(directory?: string): Promise<Database> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (directory) mkdirSync(directory, { recursive: true });
  const db = directory ? new PGlite(directory) : new PGlite();
  await db.exec(SCHEMA_SQL);
  await db.exec(SEED_SQL);
  return { query: async <T>(sql: string, params?: unknown[]) => (await db.query<T>(sql, params)).rows };
}

function connect(): Promise<Database> {
  const url = process.env.DATABASE_URL;
  if (url) return connectPostgres(url);
  if (process.env.VERCEL) {
    throw new Error("DATABASE_URL must be set: serverless file systems do not keep data.");
  }
  return connectEmbedded(path.resolve(process.env.PGLITE_DIR ?? ".data", "pglite"));
}

// Kept on globalThis so hot reloads in development reuse one connection.
const store = globalThis as unknown as { ajaiaDb?: Promise<Database> };

export async function getDb(): Promise<Database> {
  store.ajaiaDb ??= (async () => connect())().catch((error) => {
    store.ajaiaDb = undefined; // let the next request retry
    throw error;
  });
  return store.ajaiaDb;
}
