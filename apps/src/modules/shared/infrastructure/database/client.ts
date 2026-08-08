import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { config } from "../config";

export type Database = ReturnType<typeof drizzle>;

let connection: ReturnType<typeof postgres> | undefined;
let database: Database | undefined;

export function sqlConnection(): ReturnType<typeof postgres> {
  connection ??= postgres(config().DATABASE_URL, {
    max: config().APP_ENV === "production" ? 20 : 5,
    prepare: false
  });
  return connection;
}

export function db(): Database {
  database ??= drizzle(sqlConnection(), { casing: "snake_case" });
  return database;
}

export async function closeDatabase(): Promise<void> {
  await connection?.end({ timeout: 5 });
  connection = undefined;
  database = undefined;
}
