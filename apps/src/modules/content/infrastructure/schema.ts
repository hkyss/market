import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid
} from "drizzle-orm/pg-core";
import { locale, timestamps } from "@/modules/shared/infrastructure/schema";
import { media } from "@/modules/media/infrastructure/schema";

export const publishState = pgEnum("publish_state", ["draft", "published"]);

/** Blog entry: dated, authored, listed in a feed. */
export const article = pgTable(
  "article",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    coverMediaId: uuid().references(() => media.id, { onDelete: "set null" }),
    authorName: text(),
    state: publishState().notNull().default("draft"),
    publishedAt: timestamp({ withTimezone: true }),
    readingMinutes: integer(),
    ...timestamps
  },
  (table) => [index("article_published_idx").on(table.state, table.publishedAt)]
);

export const articleTranslation = pgTable(
  "article_translation",
  {
    articleId: uuid()
      .notNull()
      .references(() => article.id, { onDelete: "cascade" }),
    locale: text()
      .notNull()
      .references(() => locale.code, { onDelete: "cascade" }),
    title: text().notNull(),
    slug: text().notNull(),
    excerpt: text(),
    body: text().notNull(),
    seoTitle: text(),
    seoDescription: text()
  },
  (table) => [
    primaryKey({ columns: [table.articleId, table.locale] }),
    unique("article_translation_slug_key").on(table.locale, table.slug)
  ]
);

export const articleTag = pgTable("article_tag", {
  id: uuid()
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  slug: text().notNull().unique()
});

export const articleTagTranslation = pgTable(
  "article_tag_translation",
  {
    articleTagId: uuid()
      .notNull()
      .references(() => articleTag.id, { onDelete: "cascade" }),
    locale: text()
      .notNull()
      .references(() => locale.code, { onDelete: "cascade" }),
    name: text().notNull()
  },
  (table) => [primaryKey({ columns: [table.articleTagId, table.locale] })]
);

export const articleTagLink = pgTable(
  "article_tag_link",
  {
    articleId: uuid()
      .notNull()
      .references(() => article.id, { onDelete: "cascade" }),
    articleTagId: uuid()
      .notNull()
      .references(() => articleTag.id, { onDelete: "cascade" })
  },
  (table) => [primaryKey({ columns: [table.articleId, table.articleTagId] })]
);

/** Standalone informational page addressed by slug; never appears in a feed. */
export const page = pgTable("page", {
  id: uuid()
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  state: publishState().notNull().default("draft"),
  showInFooter: boolean().notNull().default(false),
  sortOrder: integer().notNull().default(0),
  ...timestamps
});

export const pageTranslation = pgTable(
  "page_translation",
  {
    pageId: uuid()
      .notNull()
      .references(() => page.id, { onDelete: "cascade" }),
    locale: text()
      .notNull()
      .references(() => locale.code, { onDelete: "cascade" }),
    title: text().notNull(),
    slug: text().notNull(),
    body: text().notNull(),
    seoTitle: text(),
    seoDescription: text()
  },
  (table) => [
    primaryKey({ columns: [table.pageId, table.locale] }),
    unique("page_translation_slug_key").on(table.locale, table.slug)
  ]
);

export const faqGroup = pgTable("faq_group", {
  id: uuid()
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  sortOrder: integer().notNull().default(0),
  ...timestamps
});

export const faqGroupTranslation = pgTable(
  "faq_group_translation",
  {
    faqGroupId: uuid()
      .notNull()
      .references(() => faqGroup.id, { onDelete: "cascade" }),
    locale: text()
      .notNull()
      .references(() => locale.code, { onDelete: "cascade" }),
    name: text().notNull()
  },
  (table) => [primaryKey({ columns: [table.faqGroupId, table.locale] })]
);

/** Question and answer pair; has no URL of its own. */
export const faqEntry = pgTable(
  "faq_entry",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    faqGroupId: uuid()
      .notNull()
      .references(() => faqGroup.id, { onDelete: "cascade" }),
    state: publishState().notNull().default("published"),
    sortOrder: integer().notNull().default(0),
    ...timestamps
  },
  (table) => [index("faq_entry_group_idx").on(table.faqGroupId, table.sortOrder)]
);

export const faqEntryTranslation = pgTable(
  "faq_entry_translation",
  {
    faqEntryId: uuid()
      .notNull()
      .references(() => faqEntry.id, { onDelete: "cascade" }),
    locale: text()
      .notNull()
      .references(() => locale.code, { onDelete: "cascade" }),
    question: text().notNull(),
    answer: text().notNull()
  },
  (table) => [primaryKey({ columns: [table.faqEntryId, table.locale] })]
);
