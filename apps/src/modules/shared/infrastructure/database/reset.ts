import { config } from "../config";
import { closeDatabase, sqlConnection } from "./client";

/** Drops and recreates the public schema; refuses to run outside local/test. */
async function main(): Promise<void> {
  const env = config().APP_ENV;
  if (env !== "local" && env !== "test") {
    throw new Error(`db:reset is not allowed in ${env}`);
  }
  const sql = sqlConnection();
  // The migration journal lives in its own schema. Left behind, it reports every
  // migration as applied against a database that no longer has the tables.
  await sql.unsafe(
    "DROP SCHEMA IF EXISTS drizzle CASCADE; DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
  );
  await sql.unsafe(
    "CREATE EXTENSION IF NOT EXISTS pg_trgm; CREATE EXTENSION IF NOT EXISTS unaccent;"
  );
  console.log("reset: schema dropped and recreated");
}

main()
  .catch((error: unknown) => {
    console.error("reset: failed", error);
    process.exitCode = 1;
  })
  .finally(closeDatabase);
