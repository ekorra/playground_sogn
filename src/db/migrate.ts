import path from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { closeDb, getDb } from "./index";

async function runMigrations() {
  const db = getDb();
  if (!db) {
    throw new Error("DATABASE_URL må være satt før migrering kan kjøres.");
  }

  const migrationsFolder = path.resolve(process.cwd(), "drizzle");
  await migrate(db, { migrationsFolder });
  console.log("Database-migreringer fullført (PostGIS + users).");
}

runMigrations()
  .catch((error) => {
    console.error("Migrering feilet:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
