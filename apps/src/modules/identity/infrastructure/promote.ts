import { sql } from "drizzle-orm";
import { closeDatabase, db } from "@/modules/shared";

const ROLES = new Set(["customer", "staff", "admin"]);

/** Grants a back-office role to an existing account: `npm run user:promote -- me@x.com admin`. */
async function main(): Promise<void> {
  const [email, role = "admin"] = process.argv.slice(2);
  if (!email || !ROLES.has(role)) {
    throw new Error("usage: user:promote -- <email> [customer|staff|admin]");
  }

  const rows = await db().execute<{ id: string; email: string; role: string }>(sql`
    UPDATE "user" SET role = ${role}::user_role, updated_at = now()
    WHERE lower(email) = lower(${email})
    RETURNING id, email, role
  `);

  const row = rows[0];
  if (!row) throw new Error(`no account with email ${email}`);
  console.log(`promote: ${row.email} is now ${row.role}`);
}

main()
  .catch((error: unknown) => {
    console.error("promote:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(closeDatabase);
