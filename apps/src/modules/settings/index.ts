import { sql } from "drizzle-orm";
import { db } from "@/modules/shared";

export interface ContactSettings {
  readonly company: string;
  readonly email: string;
  readonly phone: string;
  readonly addressLines: readonly string[];
  readonly hours: readonly { days: string; open: string; close: string }[];
}

export interface LoyaltySettings {
  readonly minorPerPoint: number;
  readonly maxRedemptionPercent: number;
}

export interface StoreSettings {
  readonly contact: ContactSettings;
  readonly loyalty: LoyaltySettings;
}

const FALLBACK: StoreSettings = {
  contact: {
    company: "Resonant Audio",
    email: "hello@resonant.example",
    phone: "",
    addressLines: [],
    hours: []
  },
  loyalty: { minorPerPoint: 1, maxRedemptionPercent: 50 }
};

export async function storeSettings(): Promise<StoreSettings> {
  const rows = await db().execute<{ key: string; value: unknown }>(sql`
    SELECT key, value FROM setting WHERE key IN ('contact', 'loyalty')
  `);
  const byKey = new Map(rows.map((row) => [row.key, row.value]));
  return {
    contact: (byKey.get("contact") as ContactSettings | undefined) ?? FALLBACK.contact,
    loyalty: (byKey.get("loyalty") as LoyaltySettings | undefined) ?? FALLBACK.loyalty
  };
}

export async function saveSetting(key: string, value: unknown): Promise<void> {
  await db().execute(sql`
    INSERT INTO setting (key, value) VALUES (${key}, ${JSON.stringify(value)}::jsonb)
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()
  `);
}
