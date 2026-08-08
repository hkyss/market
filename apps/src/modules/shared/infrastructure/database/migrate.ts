import { migrate } from "drizzle-orm/postgres-js/migrator";
import { closeDatabase, db } from "./client";

async function main(): Promise<void> {
  await migrate(db(), { migrationsFolder: "./drizzle" });
  console.log("migrate: up to date");
}

main()
  .catch((error: unknown) => {
    console.error("migrate: failed", error);
    process.exitCode = 1;
  })
  .finally(closeDatabase);
