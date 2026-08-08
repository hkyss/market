import { sql } from "drizzle-orm";
import { db } from "@/modules/shared";
import {
  quote,
  type ShippingOption,
  type ShippingProvider,
  type ShippingQuote,
  type ShippingQuoteInput
} from "./domain/rates";

export { quote };
export type { ShippingOption, ShippingProvider, ShippingQuote, ShippingQuoteInput };

async function optionsForCountry(countryCode: string, locale: string): Promise<ShippingOption[]> {
  const rows = await db().execute<{
    id: string;
    code: string;
    kind: ShippingOption["kind"];
    rate: Record<string, number>;
    min_days: number | null;
    max_days: number | null;
    name: string | null;
    description: string | null;
  }>(sql`
    SELECT m.id, m.code, m.kind, m.rate, m.min_days, m.max_days, t.name, t.description
    FROM shipping_method m
    JOIN shipping_zone z ON z.id = m.zone_id
    LEFT JOIN shipping_method_translation t
      ON t.shipping_method_id = m.id AND t.locale = ${locale}
    WHERE m.is_active AND z.is_active AND z.country_codes ? ${countryCode}
    ORDER BY m.sort_order
  `);

  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    kind: row.kind,
    rate: row.rate,
    name: row.name ?? row.code,
    ...(row.description ? { description: row.description } : {}),
    ...(row.min_days === null ? {} : { minDays: Number(row.min_days) }),
    ...(row.max_days === null ? {} : { maxDays: Number(row.max_days) })
  }));
}

/** Database-backed provider; a carrier API would implement the same port. */
export function configuredShippingProvider(locale: string): ShippingProvider {
  return {
    async quotesFor(input: ShippingQuoteInput): Promise<ShippingQuote[]> {
      const options = await optionsForCountry(input.countryCode, locale);
      return options.map((option) => quote(option, input));
    }
  };
}
