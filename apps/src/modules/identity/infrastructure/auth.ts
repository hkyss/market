import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { config, db } from "@/modules/shared";
import { account, session, user, verification } from "./schema";

/**
 * Better Auth owns these four tables. Commerce data lives on `customer`, which
 * this configuration deliberately never touches.
 */
export const auth = betterAuth({
  database: drizzleAdapter(db(), {
    provider: "pg",
    schema: { user, session, account, verification }
  }),
  secret: config().AUTH_SECRET,
  baseURL: config().APP_URL,
  // The browser reaches the app through the gateway, so the request Origin is not
  // the canonical APP_URL; without this every sign-in is rejected as cross-origin.
  trustedOrigins: [
    config().APP_URL,
    "http://gateway",
    "http://node:3000",
    "http://localhost:8080",
    "http://market.localhost"
  ],
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    requireEmailVerification: false
  },
  user: {
    additionalFields: {
      role: { type: "string", defaultValue: "customer", input: false }
    }
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    cookieCache: { enabled: true, maxAge: 60 * 5 }
  }
});

export type AuthSession = typeof auth.$Infer.Session;
