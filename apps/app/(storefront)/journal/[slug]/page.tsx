import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findArticle, listArticles } from "@/modules/content";
import { DEFAULT_LOCALE as LOCALE, dictionary, formatDate } from "@/i18n";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await findArticle(slug, LOCALE);
  if (!article) return {};
  return {
    title: article.seoTitle ?? article.title,
    description: article.seoDescription ?? article.excerpt,
    alternates: { canonical: `/journal/${article.slug}` },
    openGraph: { type: "article", publishedTime: article.publishedAt.toISOString() }
  };
}

export default async function ArticlePage({ params }: PageProps) {
  const { slug } = await params;
  const article = await findArticle(slug, LOCALE);
  if (!article) notFound();

  const copy = dictionary(LOCALE);
  const more = (await listArticles(LOCALE, 4)).filter((entry) => entry.slug !== article.slug);

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <Link
        href="/journal"
        className="text-2xs uppercase tracking-wide text-[var(--content-muted)] hover:text-[var(--content)]"
      >
        ← {copy.nav.journal}
      </Link>

      <article className="mt-6">
        <p className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]">
          {formatDate(article.publishedAt, LOCALE)}
          {article.authorName ? ` · ${article.authorName}` : ""}
          {article.readingMinutes ? ` · ${article.readingMinutes} min read` : ""}
        </p>
        <h1 className="mt-3 text-3xl leading-tight tracking-tightest sm:text-4xl">
          {article.title}
        </h1>
        {article.excerpt ? (
          <p className="prose-measure mt-4 text-base text-[var(--content-muted)]">
            {article.excerpt}
          </p>
        ) : null}
        <div className="prose-measure mt-10 whitespace-pre-line text-sm leading-relaxed">
          {article.body}
        </div>
      </article>

      {more.length > 0 ? (
        <aside className="mt-16 border-t border-[var(--line)] pt-8">
          <h2 className="mb-4 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
            More from the journal
          </h2>
          <ul className="flex flex-col gap-2">
            {more.slice(0, 3).map((entry) => (
              <li key={entry.id}>
                <Link
                  href={`/journal/${entry.slug}`}
                  className="text-sm hover:text-[var(--accent)]"
                >
                  {entry.title}
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      ) : null}
    </div>
  );
}
