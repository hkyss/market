import { defineConfig } from "drizzle-kit";
import { databaseUrl } from "./src/modules/shared/infrastructure/config";

export default defineConfig({
  schema: "./src/modules/*/infrastructure/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: databaseUrl() },
  casing: "snake_case",
  strict: true,
  verbose: true
});
