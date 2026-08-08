import { sql } from "drizzle-orm";
import { AppError, db, toDate } from "@/modules/shared";

export type PublishState = "draft" | "published";

export interface AdminArticleRow {
  readonly id: string;
  readonly title: string;
  readonly slug: string;
  readonly state: PublishState;
  readonly authorName?: string;
  readonly publishedAt?: Date;
}

export interface AdminArticleDraft {
  readonly id: string;
  readonly state: PublishState;
  readonly authorName?: string;
  readonly readingMinutes?: number;
  readonly title: string;
  readonly slug: string;
  readonly excerpt?: string;
  readonly body: string;
  readonly seoTitle?: string;
  readonly seoDescription?: string;
}

export async function adminArticles(locale: string): Promise<AdminArticleRow[]> {
  const rows = await db().execute<{
    id: string;
    title: string;
    slug: string;
    state: PublishState;
    author_name: string | null;
    published_at: Date | null;
  }>(sql`
    SELECT a.id, t.title, t.slug, a.state, a.author_name, a.published_at
    FROM article a
    JOIN article_translation t ON t.article_id = a.id AND t.locale = ${locale}
    ORDER BY a.published_at DESC NULLS FIRST, a.created_at DESC
  `);
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    slug: row.slug,
    state: row.state,
    ...(row.author_name ? { authorName: row.author_name } : {}),
    ...(row.published_at ? { publishedAt: toDate(row.published_at) } : {})
  }));
}

export async function adminArticle(
  id: string,
  locale: string
): Promise<AdminArticleDraft | undefined> {
  const rows = await db().execute<{
    id: string;
    state: PublishState;
    author_name: string | null;
    reading_minutes: number | null;
    title: string;
    slug: string;
    excerpt: string | null;
    body: string;
    seo_title: string | null;
    seo_description: string | null;
  }>(sql`
    SELECT a.id, a.state, a.author_name, a.reading_minutes,
           t.title, t.slug, t.excerpt, t.body, t.seo_title, t.seo_description
    FROM article a
    JOIN article_translation t ON t.article_id = a.id AND t.locale = ${locale}
    WHERE a.id = ${id}::uuid
    LIMIT 1
  `);
  const row = rows[0];
  if (!row) return undefined;
  return {
    id: row.id,
    state: row.state,
    title: row.title,
    slug: row.slug,
    body: row.body,
    ...(row.author_name ? { authorName: row.author_name } : {}),
    ...(row.reading_minutes === null ? {} : { readingMinutes: Number(row.reading_minutes) }),
    ...(row.excerpt ? { excerpt: row.excerpt } : {}),
    ...(row.seo_title ? { seoTitle: row.seo_title } : {}),
    ...(row.seo_description ? { seoDescription: row.seo_description } : {})
  };
}

export interface ArticleInput {
  readonly title: string;
  readonly slug: string;
  readonly excerpt?: string;
  readonly body: string;
  readonly authorName?: string;
  readonly readingMinutes?: number;
  readonly state: PublishState;
  readonly seoTitle?: string;
  readonly seoDescription?: string;
}

export async function createArticle(locale: string, input: ArticleInput): Promise<string> {
  return db().transaction(async (tx) => {
    const rows = await tx.execute<{ id: string }>(sql`
      INSERT INTO article (author_name, state, reading_minutes, published_at)
      VALUES (${input.authorName ?? null}, ${input.state}::publish_state,
              ${input.readingMinutes ?? null},
              ${input.state === "published" ? sql`now()` : sql`NULL`})
      RETURNING id
    `);
    const id = rows[0]?.id;
    if (!id) throw AppError.conflict("Article could not be created");
    await tx.execute(sql`
      INSERT INTO article_translation
        (article_id, locale, title, slug, excerpt, body, seo_title, seo_description)
      VALUES (${id}::uuid, ${locale}, ${input.title}, ${input.slug}, ${input.excerpt ?? null},
              ${input.body}, ${input.seoTitle ?? null}, ${input.seoDescription ?? null})
    `);
    return id;
  });
}

/** Publishing stamps the date once; re-publishing keeps the original. */
export async function saveArticle(id: string, locale: string, input: ArticleInput): Promise<void> {
  await db().transaction(async (tx) => {
    await tx.execute(sql`
      UPDATE article SET
        author_name = ${input.authorName ?? null},
        reading_minutes = ${input.readingMinutes ?? null},
        state = ${input.state}::publish_state,
        published_at = CASE
          WHEN ${input.state} = 'published' AND published_at IS NULL THEN now()
          ELSE published_at
        END,
        updated_at = now()
      WHERE id = ${id}::uuid
    `);
    await tx.execute(sql`
      UPDATE article_translation SET title = ${input.title}, slug = ${input.slug},
        excerpt = ${input.excerpt ?? null}, body = ${input.body},
        seo_title = ${input.seoTitle ?? null}, seo_description = ${input.seoDescription ?? null}
      WHERE article_id = ${id}::uuid AND locale = ${locale}
    `);
  });
}

export async function deleteArticle(id: string): Promise<void> {
  await db().execute(sql`DELETE FROM article WHERE id = ${id}::uuid`);
}

export interface AdminPageRow {
  readonly id: string;
  readonly title: string;
  readonly slug: string;
  readonly state: PublishState;
  readonly showInFooter: boolean;
  readonly sortOrder: number;
}

export interface AdminPageDraft extends AdminPageRow {
  readonly body: string;
  readonly seoTitle?: string;
  readonly seoDescription?: string;
}

export async function adminPages(locale: string): Promise<AdminPageRow[]> {
  const rows = await db().execute<{
    id: string;
    title: string;
    slug: string;
    state: PublishState;
    show_in_footer: boolean;
    sort_order: number;
  }>(sql`
    SELECT p.id, t.title, t.slug, p.state, p.show_in_footer, p.sort_order
    FROM page p
    JOIN page_translation t ON t.page_id = p.id AND t.locale = ${locale}
    ORDER BY p.sort_order, t.title
  `);
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    slug: row.slug,
    state: row.state,
    showInFooter: row.show_in_footer,
    sortOrder: Number(row.sort_order)
  }));
}

export async function adminPage(id: string, locale: string): Promise<AdminPageDraft | undefined> {
  const rows = await db().execute<{
    id: string;
    title: string;
    slug: string;
    state: PublishState;
    show_in_footer: boolean;
    sort_order: number;
    body: string;
    seo_title: string | null;
    seo_description: string | null;
  }>(sql`
    SELECT p.id, t.title, t.slug, p.state, p.show_in_footer, p.sort_order, t.body,
           t.seo_title, t.seo_description
    FROM page p
    JOIN page_translation t ON t.page_id = p.id AND t.locale = ${locale}
    WHERE p.id = ${id}::uuid
    LIMIT 1
  `);
  const row = rows[0];
  if (!row) return undefined;
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    state: row.state,
    showInFooter: row.show_in_footer,
    sortOrder: Number(row.sort_order),
    body: row.body,
    ...(row.seo_title ? { seoTitle: row.seo_title } : {}),
    ...(row.seo_description ? { seoDescription: row.seo_description } : {})
  };
}

export interface PageInput {
  readonly title: string;
  readonly slug: string;
  readonly body: string;
  readonly state: PublishState;
  readonly showInFooter: boolean;
  readonly sortOrder: number;
  readonly seoTitle?: string;
  readonly seoDescription?: string;
}

export async function createPage(locale: string, input: PageInput): Promise<string> {
  return db().transaction(async (tx) => {
    const rows = await tx.execute<{ id: string }>(sql`
      INSERT INTO page (state, show_in_footer, sort_order)
      VALUES (${input.state}::publish_state, ${input.showInFooter}, ${input.sortOrder})
      RETURNING id
    `);
    const id = rows[0]?.id;
    if (!id) throw AppError.conflict("Page could not be created");
    await tx.execute(sql`
      INSERT INTO page_translation
        (page_id, locale, title, slug, body, seo_title, seo_description)
      VALUES (${id}::uuid, ${locale}, ${input.title}, ${input.slug}, ${input.body},
              ${input.seoTitle ?? null}, ${input.seoDescription ?? null})
    `);
    return id;
  });
}

export async function savePage(id: string, locale: string, input: PageInput): Promise<void> {
  await db().transaction(async (tx) => {
    await tx.execute(sql`
      UPDATE page SET state = ${input.state}::publish_state,
        show_in_footer = ${input.showInFooter}, sort_order = ${input.sortOrder}, updated_at = now()
      WHERE id = ${id}::uuid
    `);
    await tx.execute(sql`
      UPDATE page_translation SET title = ${input.title}, slug = ${input.slug},
        body = ${input.body}, seo_title = ${input.seoTitle ?? null},
        seo_description = ${input.seoDescription ?? null}
      WHERE page_id = ${id}::uuid AND locale = ${locale}
    `);
  });
}

export async function deletePage(id: string): Promise<void> {
  await db().execute(sql`DELETE FROM page WHERE id = ${id}::uuid`);
}

export interface AdminFaqEntry {
  readonly id: string;
  readonly groupId: string;
  readonly groupName: string;
  readonly question: string;
  readonly answer: string;
  readonly state: PublishState;
  readonly sortOrder: number;
}

export async function adminFaq(locale: string): Promise<AdminFaqEntry[]> {
  const rows = await db().execute<{
    id: string;
    group_id: string;
    group_name: string;
    question: string;
    answer: string;
    state: PublishState;
    sort_order: number;
  }>(sql`
    SELECT e.id, g.id AS group_id, gt.name AS group_name, et.question, et.answer,
           e.state, e.sort_order
    FROM faq_entry e
    JOIN faq_group g ON g.id = e.faq_group_id
    JOIN faq_group_translation gt ON gt.faq_group_id = g.id AND gt.locale = ${locale}
    JOIN faq_entry_translation et ON et.faq_entry_id = e.id AND et.locale = ${locale}
    ORDER BY g.sort_order, e.sort_order
  `);
  return rows.map((row) => ({
    id: row.id,
    groupId: row.group_id,
    groupName: row.group_name,
    question: row.question,
    answer: row.answer,
    state: row.state,
    sortOrder: Number(row.sort_order)
  }));
}

export async function saveFaqEntry(
  id: string,
  locale: string,
  input: { question: string; answer: string; state: PublishState; sortOrder: number }
): Promise<void> {
  await db().transaction(async (tx) => {
    await tx.execute(sql`
      UPDATE faq_entry SET state = ${input.state}::publish_state,
        sort_order = ${input.sortOrder}, updated_at = now()
      WHERE id = ${id}::uuid
    `);
    await tx.execute(sql`
      UPDATE faq_entry_translation SET question = ${input.question}, answer = ${input.answer}
      WHERE faq_entry_id = ${id}::uuid AND locale = ${locale}
    `);
  });
}

export async function createFaqEntry(
  groupId: string,
  locale: string,
  input: { question: string; answer: string }
): Promise<void> {
  await db().transaction(async (tx) => {
    const rows = await tx.execute<{ id: string }>(sql`
      INSERT INTO faq_entry (faq_group_id, state, sort_order)
      VALUES (${groupId}::uuid, 'draft',
              COALESCE((SELECT MAX(sort_order) + 1 FROM faq_entry
                        WHERE faq_group_id = ${groupId}::uuid), 0))
      RETURNING id
    `);
    const id = rows[0]?.id;
    if (!id) throw AppError.conflict("Entry could not be created");
    await tx.execute(sql`
      INSERT INTO faq_entry_translation (faq_entry_id, locale, question, answer)
      VALUES (${id}::uuid, ${locale}, ${input.question}, ${input.answer})
    `);
  });
}

export async function deleteFaqEntry(id: string): Promise<void> {
  await db().execute(sql`DELETE FROM faq_entry WHERE id = ${id}::uuid`);
}

export async function faqGroupOptions(locale: string): Promise<{ id: string; name: string }[]> {
  return db().execute<{ id: string; name: string }>(sql`
    SELECT g.id, gt.name FROM faq_group g
    JOIN faq_group_translation gt ON gt.faq_group_id = g.id AND gt.locale = ${locale}
    ORDER BY g.sort_order
  `);
}
