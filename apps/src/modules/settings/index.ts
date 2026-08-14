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

export interface CatalogSettings {
  /**
   * At or below this count a shopper is told how many are left; above it they
   * are told only that the item is in stock. See Availability in CONTEXT.md.
   */
  readonly lowStockThreshold: number;
}

export interface SupportSettings {
  /** Shown beside the chat widget when no member of staff holds a connection. */
  readonly offlineMessage: string;
}

export interface StoreSettings {
  readonly contact: ContactSettings;
  readonly loyalty: LoyaltySettings;
  readonly catalog: CatalogSettings;
  readonly support: SupportSettings;
}

const FALLBACK: StoreSettings = {
  contact: {
    company: "Resonant Audio",
    email: "hello@resonant.example",
    phone: "",
    addressLines: [],
    hours: []
  },
  loyalty: { minorPerPoint: 1, maxRedemptionPercent: 50 },
  catalog: { lowStockThreshold: 5 },
  support: { offlineMessage: "We are away — leave a message and we will reply by email." }
};

export async function storeSettings(): Promise<StoreSettings> {
  const rows = await db().execute<{ key: string; value: unknown }>(sql`
    SELECT key, value FROM setting WHERE key IN ('contact', 'loyalty', 'catalog', 'support')
  `);
  const byKey = new Map(rows.map((row) => [row.key, row.value]));
  return {
    contact: (byKey.get("contact") as ContactSettings | undefined) ?? FALLBACK.contact,
    loyalty: (byKey.get("loyalty") as LoyaltySettings | undefined) ?? FALLBACK.loyalty,
    catalog: (byKey.get("catalog") as CatalogSettings | undefined) ?? FALLBACK.catalog,
    support: (byKey.get("support") as SupportSettings | undefined) ?? FALLBACK.support
  };
}

/** The only number the catalog needs, fetched without the rest of the settings. */
export async function lowStockThreshold(): Promise<number> {
  const rows = await db().execute<{ value: CatalogSettings }>(sql`
    SELECT value FROM setting WHERE key = 'catalog'
  `);
  const configured = rows[0]?.value?.lowStockThreshold;
  return typeof configured === "number" ? configured : FALLBACK.catalog.lowStockThreshold;
}

export async function saveSetting(key: string, value: unknown): Promise<void> {
  await db().execute(sql`
    INSERT INTO setting (key, value) VALUES (${key}, ${JSON.stringify(value)}::jsonb)
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()
  `);
}
