import type { Metadata } from "next";
import Link from "next/link";
import { listArticles } from "@/modules/content";
import { DEFAULT_LOCALE as LOCALE, dictionary, formatDate } from "@/i18n";
import { EmptyState } from "@/ui";

export const metadata: Metadata = {
  title: dictionary(LOCALE).nav.journal,
  description: "Notes on instruments, amplification and recording."
};

export default async function JournalPage() {
  const copy = dictionary(LOCALE);
  const articles = await listArticles(LOCALE);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl tracking-tightest sm:text-4xl">{copy.nav.journal}</h1>
      <p className="prose-measure mt-3 text-sm text-[var(--content-muted)]">
        Notes on instruments, amplification and recording — written by the people who set the gear
        up before it ships.
      </p>

      {articles.length === 0 ? (
        <div className="mt-10">
          <EmptyState title="Nothing published yet" />
        </div>
      ) : (
        <ul className="mt-12 divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {articles.map((article) => (
            <li key={article.id} className="py-7">
              <article className="flex flex-col gap-2">
                <p className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]">
                  {formatDate(article.publishedAt, LOCALE)}
                  {article.readingMinutes ? ` · ${article.readingMinutes} min read` : ""}
                </p>
                <h2 className="text-xl tracking-tightest">
                  <Link href={`/journal/${article.slug}`} className="hover:text-[var(--accent)]">
                    {article.title}
                  </Link>
                </h2>
                {article.excerpt ? (
                  <p className="prose-measure text-sm text-[var(--content-muted)]">
                    {article.excerpt}
                  </p>
                ) : null}
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
