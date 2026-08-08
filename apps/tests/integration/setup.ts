import { afterAll } from "vitest";
import { closeDatabase } from "@/modules/shared/infrastructure/database/client";

process.env.APP_ENV ??= "test";
process.env.AUTH_SECRET ??= "integration-test-secret-value";

afterAll(closeDatabase);
