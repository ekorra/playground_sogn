import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createMigrationPool } from "./index";
import * as schema from "./schema";

async function runMigrations() {
  const migrationPool = createMigrationPool();
  if (!migrationPool) {
    throw new Error("DATABASE_URL_DIRECT eller DATABASE_URL må være satt før migrering kan kjøres.");
  }

  try {
    const db = drizzle(migrationPool, { schema });
    const migrationsFolder = path.resolve(process.cwd(), "drizzle");
    await migrate(db, { migrationsFolder });
    console.log("Database-migreringer fullført (PostGIS + users).");
  } finally {
    await migrationPool.end();
  }
}

runMigrations().catch((error) => {
  console.error("Migrering feilet:", error);
  process.exitCode = 1;
});
