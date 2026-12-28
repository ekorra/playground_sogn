import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { logUpstreamError } from "@/lib/log";
import { buildPoolConfig, getDatabaseConnectionString } from "./config";
import * as schema from "./schema";

export type Database = NodePgDatabase<typeof schema>;

let pool: Pool | null = null;
let dbInstance: Database | null = null;

export function isDatabaseConfigured(): boolean {
  return getDatabaseConnectionString() !== null;
}

export function getDb(): Database | null {
  const connectionString = getDatabaseConnectionString();
  if (!connectionString) {
    return null;
  }

  if (!dbInstance) {
    pool = new Pool(buildPoolConfig(connectionString));
    // Hindrer uhåndtert exception hvis Neon lukker en idle-tilkobling.
    pool.on("error", (error) => {
      logUpstreamError({
        route: "db/pool",
        upstream: "postgres",
        error,
      });
    });
    dbInstance = drizzle(pool, { schema });
  }

  return dbInstance;
}

export function createMigrationPool(): Pool | null {
  const connectionString = getDatabaseConnectionString({ preferDirect: true });
  if (!connectionString) {
    return null;
  }

  const migrationPool = new Pool(buildPoolConfig(connectionString, { max: 1 }));
  migrationPool.on("error", (error) => {
    logUpstreamError({
      route: "db/migrate",
      upstream: "postgres",
      error,
    });
  });
  return migrationPool;
}

export async function closeDb(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    dbInstance = null;
  }
}
