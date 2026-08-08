import { sql } from "drizzle-orm";
import { index, integer, pgEnum, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { timestamps } from "@/modules/shared/infrastructure/schema";

export const mediaKind = pgEnum("media_kind", ["image", "document"]);

export const media = pgTable(
  "media",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    kind: mediaKind().notNull().default("image"),
    /** Object key inside the S3 bucket; the bucket itself lives in config. */
    storageKey: text().notNull().unique(),
    originalName: text().notNull(),
    mimeType: text().notNull(),
    sizeBytes: integer().notNull(),
    width: integer(),
    height: integer(),
    blurDataUrl: text(),
    checksum: text().notNull(),
    ...timestamps
  },
  (table) => [index("media_checksum_idx").on(table.checksum)]
);
