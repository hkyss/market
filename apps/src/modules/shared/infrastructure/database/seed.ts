import { sql } from "drizzle-orm";
import { closeDatabase, db, sqlConnection } from "./client";
import { config } from "../config";
import {
  ATTRIBUTES,
  BRANDS,
  CATEGORIES,
  CATEGORY_FILTERS,
  PRODUCTS,
  type SeedCategory
} from "./seed-data";
import { DEFAULT_LOCALE as LOCALE } from "@/i18n";

async function main(): Promise<void> {
  const env = config().APP_ENV;
  if (env !== "local" && env !== "test") {
    throw new Error(`db:seed is not allowed in ${env}`);
  }

  await truncate();
  await seedLocales();
  await seedLoyaltyTiers();
  await seedShipping();
  const brandIds = await seedBrands();
  const categoryIds = await seedCategories(CATEGORIES, null);
  const attributeIds = await seedAttributes();
  await seedCategoryFilters(categoryIds, attributeIds);
  await seedProducts(categoryIds, brandIds);
  await seedLandingPages(categoryIds);
  await seedContent();
  await seedSettings();

  console.log(`seed: ${PRODUCTS.length} products across ${categoryIds.size} categories`);
}

async function truncate(): Promise<void> {
  await sqlConnection().unsafe(`
    TRUNCATE
      product, product_translation, product_category, product_media,
      variant, variant_price,
      category, category_translation,
      attribute_definition, attribute_definition_translation,
      attribute_option, attribute_option_translation, category_filter,
      filter_landing_page, filter_landing_page_translation,
      brand, media,
      promotion, promotion_translation, promo_code,
      article, article_translation, article_tag, article_tag_translation, article_tag_link,
      page, page_translation, faq_group, faq_group_translation, faq_entry, faq_entry_translation,
      shipping_zone, shipping_method, shipping_method_translation,
      loyalty_tier, setting, locale
    RESTART IDENTITY CASCADE
  `);
}

async function seedLocales(): Promise<void> {
  await db().execute(sql`
    INSERT INTO locale (code, name, is_default, is_active, text_search_config, sort_order)
    VALUES ('en', 'English', true, true, 'english', 0)
  `);
}

async function seedLoyaltyTiers(): Promise<void> {
  await db().execute(sql`
    INSERT INTO loyalty_tier (code, name, threshold_minor, discount_percent, earn_rate_basis_points, sort_order)
    VALUES
      ('bronze', 'Bronze', 0, 0, 100, 0),
      ('silver', 'Silver', 100000, 5, 150, 1),
      ('gold', 'Gold', 500000, 10, 200, 2)
  `);
}

async function seedShipping(): Promise<void> {
  const zones = await db().execute<{ id: string }>(sql`
    INSERT INTO shipping_zone (name, country_codes, sort_order)
    VALUES ('Domestic', '["US"]'::jsonb, 0)
    RETURNING id
  `);
  const zoneId = zones[0]?.id;
  if (!zoneId) throw new Error("seed: shipping zone was not created");

  const methods: [string, string, unknown, number, number][] = [
    ["standard", "free_over", { thresholdMinor: 50_000, belowMinor: 990 }, 3, 6],
    ["express", "flat", { amountMinor: 2_490 }, 1, 2],
    ["pickup", "pickup", { amountMinor: 0 }, 0, 1]
  ];

  for (const [index, [code, kind, rate, minDays, maxDays]] of methods.entries()) {
    const rows = await db().execute<{ id: string }>(sql`
      INSERT INTO shipping_method (zone_id, code, kind, currency, rate, min_days, max_days, sort_order)
      VALUES (${zoneId}::uuid, ${code}, ${kind}::shipping_rate_kind, 'USD',
              ${JSON.stringify(rate)}::jsonb, ${minDays}, ${maxDays}, ${index})
      RETURNING id
    `);
    const label =
      code === "standard"
        ? "Standard delivery"
        : code === "express"
          ? "Express delivery"
          : "Collect in store";
    await db().execute(sql`
      INSERT INTO shipping_method_translation (shipping_method_id, locale, name)
      VALUES (${rows[0]?.id}::uuid, ${LOCALE}, ${label})
    `);
  }
}

async function seedBrands(): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const [index, brand] of BRANDS.entries()) {
    const rows = await db().execute<{ id: string }>(sql`
      INSERT INTO brand (slug, name, sort_order) VALUES (${brand.slug}, ${brand.name}, ${index})
      RETURNING id
    `);
    ids.set(brand.slug, rows[0]?.id ?? "");
  }
  return ids;
}

async function seedCategories(
  nodes: readonly SeedCategory[],
  parentId: string | null,
  ids = new Map<string, string>()
): Promise<Map<string, string>> {
  for (const [index, node] of nodes.entries()) {
    const rows = await db().execute<{ id: string }>(sql`
      INSERT INTO category (parent_id, sort_order)
      VALUES (${parentId}::uuid, ${index})
      RETURNING id
    `);
    const id = rows[0]?.id ?? "";
    ids.set(node.slug, id);
    await db().execute(sql`
      INSERT INTO category_translation (category_id, locale, name, slug, description, seo_title, seo_description)
      VALUES (${id}::uuid, ${LOCALE}, ${node.name}, ${node.slug}, ${node.description},
              ${node.name}, ${node.description})
    `);
    if (node.children) await seedCategories(node.children, id, ids);
  }
  return ids;
}

async function seedAttributes(): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const [index, attribute] of ATTRIBUTES.entries()) {
    const rows = await db().execute<{ id: string }>(sql`
      INSERT INTO attribute_definition (key, type, unit, default_widget, sort_order)
      VALUES (${attribute.key}, ${attribute.type}::attribute_type, ${attribute.unit ?? null},
              ${attribute.widget}::filter_widget, ${index})
      RETURNING id
    `);
    const id = rows[0]?.id ?? "";
    ids.set(attribute.key, id);
    await db().execute(sql`
      INSERT INTO attribute_definition_translation (attribute_definition_id, locale, name)
      VALUES (${id}::uuid, ${LOCALE}, ${attribute.label})
    `);

    for (const [optionIndex, option] of (attribute.options ?? []).entries()) {
      const optionRows = await db().execute<{ id: string }>(sql`
        INSERT INTO attribute_option (attribute_definition_id, value, hex_color, sort_order)
        VALUES (${id}::uuid, ${option.value}, ${option.hexColor ?? null}, ${optionIndex})
        RETURNING id
      `);
      await db().execute(sql`
        INSERT INTO attribute_option_translation (attribute_option_id, locale, label)
        VALUES (${optionRows[0]?.id}::uuid, ${LOCALE}, ${option.label})
      `);
    }
  }
  return ids;
}

async function seedCategoryFilters(
  categoryIds: ReadonlyMap<string, string>,
  attributeIds: ReadonlyMap<string, string>
): Promise<void> {
  for (const [categorySlug, keys] of Object.entries(CATEGORY_FILTERS)) {
    const categoryId = categoryIds.get(categorySlug);
    if (!categoryId) continue;
    for (const [index, key] of keys.entries()) {
      const attributeId = attributeIds.get(key);
      const widget = ATTRIBUTES.find((entry) => entry.key === key)?.widget;
      if (!attributeId || !widget) continue;
      await db().execute(sql`
        INSERT INTO category_filter (category_id, attribute_definition_id, widget, sort_order)
        VALUES (${categoryId}::uuid, ${attributeId}::uuid, ${widget}::filter_widget, ${index})
      `);
    }
  }
}

async function seedProducts(
  categoryIds: ReadonlyMap<string, string>,
  brandIds: ReadonlyMap<string, string>
): Promise<void> {
  for (const product of PRODUCTS) {
    const categoryId = categoryIds.get(product.categorySlug);
    const brandId = brandIds.get(product.brandSlug);
    if (!categoryId) throw new Error(`seed: unknown category ${product.categorySlug}`);

    const rows = await db().execute<{ id: string }>(sql`
      INSERT INTO product (brand_id, primary_category_id, status, attributes, is_featured, published_at)
      VALUES (${brandId ?? null}::uuid, ${categoryId}::uuid, 'active',
              ${JSON.stringify(product.attributes)}::jsonb, ${product.featured ?? false}, now())
      RETURNING id
    `);
    const productId = rows[0]?.id ?? "";

    await db().execute(sql`
      INSERT INTO product_translation (product_id, locale, name, slug, summary, description, seo_title, seo_description)
      VALUES (${productId}::uuid, ${LOCALE}, ${product.name}, ${product.slug}, ${product.summary},
              ${product.description}, ${product.name}, ${product.summary})
    `);

    for (const extra of product.extraCategories ?? []) {
      const extraId = categoryIds.get(extra);
      if (!extraId) continue;
      await db().execute(sql`
        INSERT INTO product_category (product_id, category_id)
        VALUES (${productId}::uuid, ${extraId}::uuid)
        ON CONFLICT DO NOTHING
      `);
    }

    for (const [index, variant] of product.variants.entries()) {
      const variantRows = await db().execute<{ id: string }>(sql`
        INSERT INTO variant (product_id, sku, options, stock_quantity, weight_grams, sort_order)
        VALUES (${productId}::uuid, ${variant.sku}, ${JSON.stringify(variant.options)}::jsonb,
                ${variant.stock}, ${variant.weightGrams}, ${index})
        RETURNING id
      `);
      await db().execute(sql`
        INSERT INTO variant_price (variant_id, currency, amount_minor, compare_at_minor)
        VALUES (${variantRows[0]?.id}::uuid, 'USD', ${variant.priceMinor},
                ${variant.compareAtMinor ?? null})
      `);
    }
  }
}

/** SEO-promoted filter combinations, editable in the admin like any other page. */
async function seedLandingPages(categoryIds: ReadonlyMap<string, string>): Promise<void> {
  const pages: [string, string, Record<string, unknown>, string, string][] = [
    [
      "electric-guitars",
      "humbucker-electric-guitars",
      { pickups: ["hh"] },
      "Humbucker electric guitars",
      "Twin-coil bridge and neck pickups: more output, less hum, and the tone under most rock records."
    ],
    [
      "cables",
      "balanced-xlr-cables",
      { connector: ["xlr"], balanced: true },
      "Balanced XLR cables",
      "Balanced runs stay quiet next to lighting rigs and dimmer packs, which is why every microphone uses them."
    ]
  ];

  for (const [categorySlug, slug, filter, heading, intro] of pages) {
    const categoryId = categoryIds.get(categorySlug);
    if (!categoryId) continue;
    const rows = await db().execute<{ id: string }>(sql`
      INSERT INTO filter_landing_page (category_id, filter, is_active)
      VALUES (${categoryId}::uuid, ${JSON.stringify(filter)}::jsonb, true)
      RETURNING id
    `);
    await db().execute(sql`
      INSERT INTO filter_landing_page_translation
        (filter_landing_page_id, locale, slug, heading, intro, seo_title, seo_description)
      VALUES (${rows[0]?.id}::uuid, ${LOCALE}, ${slug}, ${heading}, ${intro}, ${heading}, ${intro})
    `);
  }
}

async function seedContent(): Promise<void> {
  const pages: [string, string, string][] = [
    ["delivery", "Delivery", "Orders leave the same working day when placed before 14:00."],
    ["returns", "Returns", "Fourteen days to change your mind on anything unmarked."],
    ["terms", "Terms", "The terms under which this store sells goods."],
    ["privacy", "Privacy", "What we store, why, and for how long."]
  ];
  for (const [index, [slug, title, body]] of pages.entries()) {
    const rows = await db().execute<{ id: string }>(sql`
      INSERT INTO page (state, show_in_footer, sort_order)
      VALUES ('published', true, ${index}) RETURNING id
    `);
    await db().execute(sql`
      INSERT INTO page_translation (page_id, locale, title, slug, body, seo_title, seo_description)
      VALUES (${rows[0]?.id}::uuid, ${LOCALE}, ${title}, ${slug}, ${body}, ${title}, ${body})
    `);
  }

  const groups: [string, [string, string][]][] = [
    [
      "Ordering",
      [
        [
          "Do you set instruments up before shipping?",
          "Every guitar and bass is levelled, intonated and restrung before it is packed."
        ],
        [
          "Can I reserve an item?",
          "Stock is held only once an order is placed; there is no separate reservation step."
        ]
      ]
    ],
    [
      "Delivery and returns",
      [
        [
          "How long does delivery take?",
          "Standard delivery is three to six working days; express is one to two."
        ],
        [
          "What condition must a return be in?",
          "Unmarked, with all supplied accessories and the original packaging."
        ]
      ]
    ]
  ];
  for (const [groupIndex, [name, entries]] of groups.entries()) {
    const groupRows = await db().execute<{ id: string }>(sql`
      INSERT INTO faq_group (sort_order) VALUES (${groupIndex}) RETURNING id
    `);
    const groupId = groupRows[0]?.id ?? "";
    await db().execute(sql`
      INSERT INTO faq_group_translation (faq_group_id, locale, name)
      VALUES (${groupId}::uuid, ${LOCALE}, ${name})
    `);
    for (const [entryIndex, [question, answer]] of entries.entries()) {
      const entryRows = await db().execute<{ id: string }>(sql`
        INSERT INTO faq_entry (faq_group_id, state, sort_order)
        VALUES (${groupId}::uuid, 'published', ${entryIndex}) RETURNING id
      `);
      await db().execute(sql`
        INSERT INTO faq_entry_translation (faq_entry_id, locale, question, answer)
        VALUES (${entryRows[0]?.id}::uuid, ${LOCALE}, ${question}, ${answer})
      `);
    }
  }

  const articles: [string, string, string, string][] = [
    [
      "choosing-your-first-electric-guitar",
      "Choosing your first electric guitar",
      "Scale length, pickup layout and weight matter more than brand at this stage.",
      "The first decision is scale length, because it sets string tension and how far your hand has to travel. A 648 mm scale is the common reference; 628 mm feels slacker under the fingers at the same gauge.\n\nPickup layout is the second decision and the one most people over-think. Three single coils cover clean and edge-of-breakup territory; a bridge humbucker adds output where a band gets loud. Everything else is preference.\n\nWeight is the decision nobody makes and everybody regrets. Play standing up before you commit."
    ],
    [
      "why-your-mixes-do-not-translate",
      "Why your mixes do not translate",
      "It is almost always the room, and almost never the monitors.",
      "A monitor with a flat response in an anechoic chamber is not flat in a bedroom. Below roughly 300 Hz, the room contributes more to what you hear than the speaker does.\n\nBefore replacing anything, move the listening position out of the exact centre of the room and away from the rear wall. Then check a mix on headphones and in a car. If the low end differs wildly, the room is telling you a story the monitors are not."
    ],
    [
      "cable-failure-and-how-to-avoid-it",
      "Cable failure, and how to avoid it",
      "The connector strain relief fails first. Everything else is secondary.",
      "Cables rarely fail in the middle. They fail where the conductor meets the connector, because that is where repeated bending concentrates.\n\nCoil over-under rather than around your elbow, and the jacket will not develop memory. Buy cables with moulded or fully captured strain relief, and the joint will outlast the jacket."
    ]
  ];
  for (const [slug, title, excerpt, body] of articles) {
    const rows = await db().execute<{ id: string }>(sql`
      INSERT INTO article (author_name, state, published_at, reading_minutes)
      VALUES ('Editorial', 'published', now(), 4) RETURNING id
    `);
    await db().execute(sql`
      INSERT INTO article_translation (article_id, locale, title, slug, excerpt, body, seo_title, seo_description)
      VALUES (${rows[0]?.id}::uuid, ${LOCALE}, ${title}, ${slug}, ${excerpt}, ${body}, ${title}, ${excerpt})
    `);
  }

  const promoRows = await db().execute<{ id: string }>(sql`
    INSERT INTO promotion (code, discount_kind, discount_value, condition, starts_at, ends_at, is_active)
    VALUES ('studio-season', 'percentage', 15, '{}'::jsonb, now() - interval '1 day',
            now() + interval '30 days', true)
    RETURNING id
  `);
  await db().execute(sql`
    INSERT INTO promotion_translation (promotion_id, locale, name, slug, summary, body, seo_title, seo_description)
    VALUES (${promoRows[0]?.id}::uuid, ${LOCALE}, 'Studio season', 'studio-season',
            'Fifteen percent off capture and monitoring through the end of the month.',
            'Interfaces, microphones and monitors are reduced while the season runs. The discount applies in the cart; no code is needed.',
            'Studio season', 'Fifteen percent off studio equipment.')
  `);

  await db().execute(sql`
    INSERT INTO promo_code (code, discount_kind, discount_value, minimum_order_minor, starts_at, is_active)
    VALUES ('WELCOME50', 'fixed_amount', 5000, 30000, now() - interval '1 day', true)
  `);
}

async function seedSettings(): Promise<void> {
  const contact = {
    company: "Resonant Audio",
    email: "hello@resonant.example",
    phone: "+1 555 0142",
    addressLines: ["48 Foundry Street", "Portland, OR 97209"],
    hours: [
      { days: "Monday to Friday", open: "10:00", close: "19:00" },
      { days: "Saturday", open: "11:00", close: "17:00" }
    ]
  };
  await db().execute(sql`
    INSERT INTO setting (key, value) VALUES ('contact', ${JSON.stringify(contact)}::jsonb)
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
  `);
  await db().execute(sql`
    INSERT INTO setting (key, value)
    VALUES ('loyalty', '{"minorPerPoint":1,"maxRedemptionPercent":50}'::jsonb)
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
  `);
}

main()
  .catch((error: unknown) => {
    console.error("seed: failed", error);
    process.exitCode = 1;
  })
  .finally(closeDatabase);
