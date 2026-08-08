import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid
} from "drizzle-orm/pg-core";
import { timestamps } from "@/modules/shared/infrastructure/schema";

export const userRole = pgEnum("user_role", ["customer", "staff", "admin"]);
export const addressKind = pgEnum("address_kind", ["shipping", "billing"]);

/** Authentication identity. Owned by Better Auth; never holds commerce data. */
export const user = pgTable("user", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  role: userRole().notNull().default("customer"),
  banned: boolean().notNull().default(false),
  banReason: text(),
  banExpires: timestamp({ withTimezone: true }),
  ...timestamps
});

export const session = pgTable(
  "session",
  {
    id: text().primaryKey(),
    token: text().notNull().unique(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    ipAddress: text(),
    userAgent: text(),
    impersonatedBy: text(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    ...timestamps
  },
  (table) => [index("session_user_idx").on(table.userId)]
);

export const account = pgTable(
  "account",
  {
    id: text().primaryKey(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: timestamp({ withTimezone: true }),
    refreshTokenExpiresAt: timestamp({ withTimezone: true }),
    scope: text(),
    password: text(),
    ...timestamps
  },
  (table) => [unique("account_provider_key").on(table.providerId, table.accountId)]
);

export const verification = pgTable(
  "verification",
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    ...timestamps
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)]
);

/**
 * Commercial identity. Exists without an account so guests can order, and is
 * linked to a user only once that email has been verified.
 */
export const customer = pgTable(
  "customer",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: text().references(() => user.id, { onDelete: "set null" }),
    email: text().notNull(),
    firstName: text(),
    lastName: text(),
    phone: text(),
    marketingOptIn: boolean().notNull().default(false),
    /** Denormalised from the loyalty ledger for list views; never authoritative. */
    loyaltyPointsBalance: integer().notNull().default(0),
    loyaltyTier: text().notNull().default("bronze"),
    notes: text(),
    ...timestamps
  },
  (table) => [
    unique("customer_user_key").on(table.userId),
    index("customer_email_idx").on(table.email)
  ]
);

export const address = pgTable(
  "address",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    customerId: uuid()
      .notNull()
      .references(() => customer.id, { onDelete: "cascade" }),
    kind: addressKind().notNull().default("shipping"),
    isDefault: boolean().notNull().default(false),
    recipientName: text().notNull(),
    phone: text(),
    countryCode: text().notNull(),
    region: text(),
    city: text().notNull(),
    postalCode: text().notNull(),
    line1: text().notNull(),
    line2: text(),
    ...timestamps
  },
  (table) => [index("address_customer_idx").on(table.customerId, table.kind)]
);
