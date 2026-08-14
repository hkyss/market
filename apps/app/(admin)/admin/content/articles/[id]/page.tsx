import Link from "next/link";
import { notFound } from "next/navigation";
import { adminArticle, deleteArticleAction } from "@/modules/admin";
import { ArticleEditor, DeleteContentButton } from "@/modules/admin/ui";
import { Badge } from "@/ui";
import { DEFAULT_LOCALE as LOCALE } from "@/i18n";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EditArticlePage({ params }: PageProps) {
  const { id } = await params;
  const article = await adminArticle(id, LOCALE);
  if (!article) notFound();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href="/admin/content/articles"
          className="text-2xs text-[var(--content-muted)] hover:text-[var(--content)]"
        >
          ← Journal
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl tracking-tightest">{article.title}</h1>
          <Badge tone={article.state === "published" ? "positive" : "caution"}>
            {article.state}
          </Badge>
        </div>
        {article.state === "published" ? (
          <Link
            href={`/journal/${article.slug}`}
            className="mt-1 inline-block text-sm text-[var(--content-muted)] underline underline-offset-4"
          >
            View on site
          </Link>
        ) : null}
      </div>
      <ArticleEditor
        article={article}
        footer={
          <DeleteContentButton
            action={deleteArticleAction}
            id={article.id}
            label="Delete article"
          />
        }
      />
    </div>
  );
}
