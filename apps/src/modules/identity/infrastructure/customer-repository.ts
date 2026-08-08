import { sql } from "drizzle-orm";
import { AppError, db } from "@/modules/shared";

export interface CustomerRecord {
  readonly id: string;
  readonly userId?: string;
  readonly email: string;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly phone?: string;
  readonly loyaltyTier: string;
}

interface CustomerRow extends Record<string, unknown> {
  id: string;
  user_id: string | null;
  email: string;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  loyalty_tier: string;
}

function toRecord(row: CustomerRow): CustomerRecord {
  return {
    id: row.id,
    email: row.email,
    loyaltyTier: row.loyalty_tier,
    ...(row.user_id ? { userId: row.user_id } : {}),
    ...(row.first_name ? { firstName: row.first_name } : {}),
    ...(row.last_name ? { lastName: row.last_name } : {}),
    ...(row.phone ? { phone: row.phone } : {})
  };
}

const COLUMNS = sql`id, user_id, email, first_name, last_name, phone, loyalty_tier`;

export async function findCustomerByUserId(userId: string): Promise<CustomerRecord | undefined> {
  const rows = await db().execute<CustomerRow>(sql`
    SELECT ${COLUMNS} FROM customer WHERE user_id = ${userId} LIMIT 1
  `);
  return rows[0] ? toRecord(rows[0]) : undefined;
}

export async function findCustomerById(id: string): Promise<CustomerRecord | undefined> {
  const rows = await db().execute<CustomerRow>(sql`
    SELECT ${COLUMNS} FROM customer WHERE id = ${id}::uuid LIMIT 1
  `);
  return rows[0] ? toRecord(rows[0]) : undefined;
}

export async function createGuestCustomer(
  email: string,
  details: { firstName?: string; lastName?: string; phone?: string } = {}
): Promise<CustomerRecord> {
  const rows = await db().execute<CustomerRow>(sql`
    INSERT INTO customer (email, first_name, last_name, phone)
    VALUES (${email}, ${details.firstName ?? null}, ${details.lastName ?? null},
            ${details.phone ?? null})
    RETURNING ${COLUMNS}
  `);
  const row = rows[0];
  if (!row) throw AppError.conflict("Customer could not be created");
  return toRecord(row);
}

/**
 * Links guest orders to a newly registered account. Only runs once the address
 * is verified — otherwise registering with someone else's email would hand over
 * their order history.
 */
export async function claimGuestCustomers(
  userId: string,
  email: string,
  emailVerified: boolean
): Promise<CustomerRecord> {
  const existing = await findCustomerByUserId(userId);
  if (existing) return existing;

  if (emailVerified) {
    const claimed = await db().execute<CustomerRow>(sql`
      UPDATE customer SET user_id = ${userId}, updated_at = now()
      WHERE user_id IS NULL AND lower(email) = lower(${email})
        AND id = (
          SELECT id FROM customer
          WHERE user_id IS NULL AND lower(email) = lower(${email})
          ORDER BY created_at LIMIT 1
        )
      RETURNING ${COLUMNS}
    `);
    if (claimed[0]) return toRecord(claimed[0]);
  }

  const rows = await db().execute<CustomerRow>(sql`
    INSERT INTO customer (user_id, email) VALUES (${userId}, ${email})
    RETURNING ${COLUMNS}
  `);
  const row = rows[0];
  if (!row) throw AppError.conflict("Customer could not be created");
  return toRecord(row);
}

export interface AddressRecord {
  readonly id: string;
  readonly kind: "shipping" | "billing";
  readonly isDefault: boolean;
  readonly recipientName: string;
  readonly phone?: string;
  readonly countryCode: string;
  readonly region?: string;
  readonly city: string;
  readonly postalCode: string;
  readonly line1: string;
  readonly line2?: string;
}

export async function addressesFor(customerId: string): Promise<AddressRecord[]> {
  const rows = await db().execute<{
    id: string;
    kind: "shipping" | "billing";
    is_default: boolean;
    recipient_name: string;
    phone: string | null;
    country_code: string;
    region: string | null;
    city: string;
    postal_code: string;
    line1: string;
    line2: string | null;
  }>(sql`
    SELECT id, kind, is_default, recipient_name, phone, country_code, region, city,
           postal_code, line1, line2
    FROM address WHERE customer_id = ${customerId}::uuid
    ORDER BY is_default DESC, created_at
  `);

  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    isDefault: row.is_default,
    recipientName: row.recipient_name,
    countryCode: row.country_code,
    city: row.city,
    postalCode: row.postal_code,
    line1: row.line1,
    ...(row.phone ? { phone: row.phone } : {}),
    ...(row.region ? { region: row.region } : {}),
    ...(row.line2 ? { line2: row.line2 } : {})
  }));
}

export async function saveAddress(
  customerId: string,
  address: Omit<AddressRecord, "id" | "isDefault"> & { isDefault?: boolean }
): Promise<void> {
  await db().execute(sql`
    INSERT INTO address (customer_id, kind, is_default, recipient_name, phone, country_code,
                         region, city, postal_code, line1, line2)
    VALUES (${customerId}::uuid, ${address.kind}::address_kind, ${address.isDefault ?? false},
            ${address.recipientName}, ${address.phone ?? null}, ${address.countryCode},
            ${address.region ?? null}, ${address.city}, ${address.postalCode},
            ${address.line1}, ${address.line2 ?? null})
  `);
}
