import { sql } from "drizzle-orm";
import { db, toDate } from "@/modules/shared";
import { mediaUrl } from "@/modules/media";

export interface ArticleSummary {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly excerpt?: string;
  readonly authorName?: string;
  readonly coverUrl?: string;
  readonly readingMinutes?: number;
  readonly publishedAt: Date;
}

export interface ArticleDetail extends ArticleSummary {
  readonly body: string;
  readonly seoTitle?: string;
  readonly seoDescription?: string;
}

interface ArticleRow extends Record<string, unknown> {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  author_name: string | null;
  cover_key: string | null;
  reading_minutes: number | null;
  published_at: Date;
  body?: string;
  seo_title?: string | null;
  seo_description?: string | null;
}

function toSummary(row: ArticleRow): ArticleSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    publishedAt: toDate(row.published_at),
    ...(row.excerpt ? { excerpt: row.excerpt } : {}),
    ...(row.author_name ? { authorName: row.author_name } : {}),
    ...(row.cover_key ? { coverUrl: mediaUrl(row.cover_key) } : {}),
    ...(row.reading_minutes === null ? {} : { readingMinutes: Number(row.reading_minutes) })
  };
}

const ARTICLE_SELECT = sql`
  a.id, t.slug, t.title, t.excerpt, a.author_name, m.storage_key AS cover_key,
  a.reading_minutes, a.published_at
`;

export async function listArticles(locale: string, limit = 24): Promise<ArticleSummary[]> {
  const rows = await db().execute<ArticleRow>(sql`
    SELECT ${ARTICLE_SELECT}
    FROM article a
    JOIN article_translation t ON t.article_id = a.id AND t.locale = ${locale}
    LEFT JOIN media m ON m.id = a.cover_media_id
    WHERE a.state = 'published' AND a.published_at <= now()
    ORDER BY a.published_at DESC
    LIMIT ${limit}
  `);
  return rows.map(toSummary);
}

export async function findArticle(
  slug: string,
  locale: string
): Promise<ArticleDetail | undefined> {
  const rows = await db().execute<ArticleRow>(sql`
    SELECT ${ARTICLE_SELECT}, t.body, t.seo_title, t.seo_description
    FROM article a
    JOIN article_translation t ON t.article_id = a.id AND t.locale = ${locale}
    LEFT JOIN media m ON m.id = a.cover_media_id
    WHERE t.slug = ${slug} AND a.state = 'published'
    LIMIT 1
  `);
  const row = rows[0];
  if (!row) return undefined;
  return {
    ...toSummary(row),
    body: row.body ?? "",
    ...(row.seo_title ? { seoTitle: row.seo_title } : {}),
    ...(row.seo_description ? { seoDescription: row.seo_description } : {})
  };
}

export interface PageContent {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly body: string;
  readonly seoTitle?: string;
  readonly seoDescription?: string;
}

export async function listFooterPages(locale: string): Promise<{ slug: string; title: string }[]> {
  return db().execute<{ slug: string; title: string }>(sql`
    SELECT t.slug, t.title
    FROM page p
    JOIN page_translation t ON t.page_id = p.id AND t.locale = ${locale}
    WHERE p.state = 'published' AND p.show_in_footer
    ORDER BY p.sort_order
  `);
}

export async function findPage(slug: string, locale: string): Promise<PageContent | undefined> {
  const rows = await db().execute<{
    id: string;
    slug: string;
    title: string;
    body: string;
    seo_title: string | null;
    seo_description: string | null;
  }>(sql`
    SELECT p.id, t.slug, t.title, t.body, t.seo_title, t.seo_description
    FROM page p
    JOIN page_translation t ON t.page_id = p.id AND t.locale = ${locale}
    WHERE t.slug = ${slug} AND p.state = 'published'
    LIMIT 1
  `);
  const row = rows[0];
  if (!row) return undefined;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    body: row.body,
    ...(row.seo_title ? { seoTitle: row.seo_title } : {}),
    ...(row.seo_description ? { seoDescription: row.seo_description } : {})
  };
}

export interface FaqGroupView {
  readonly id: string;
  readonly name: string;
  readonly entries: readonly { id: string; question: string; answer: string }[];
}

export async function faqGroups(locale: string): Promise<FaqGroupView[]> {
  const rows = await db().execute<{
    group_id: string;
    group_name: string;
    entry_id: string;
    question: string;
    answer: string;
  }>(sql`
    SELECT g.id AS group_id, gt.name AS group_name, e.id AS entry_id, et.question, et.answer
    FROM faq_group g
    JOIN faq_group_translation gt ON gt.faq_group_id = g.id AND gt.locale = ${locale}
    JOIN faq_entry e ON e.faq_group_id = g.id AND e.state = 'published'
    JOIN faq_entry_translation et ON et.faq_entry_id = e.id AND et.locale = ${locale}
    ORDER BY g.sort_order, e.sort_order
  `);

  const groups = new Map<string, FaqGroupView>();
  for (const row of rows) {
    const existing = groups.get(row.group_id);
    const entry = { id: row.entry_id, question: row.question, answer: row.answer };
    if (existing) {
      groups.set(row.group_id, { ...existing, entries: [...existing.entries, entry] });
      continue;
    }
    groups.set(row.group_id, { id: row.group_id, name: row.group_name, entries: [entry] });
  }
  return [...groups.values()];
}
