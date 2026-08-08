import Link from "next/link";
import { ArticleEditor } from "@/modules/admin/ui";

export default function NewArticlePage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href="/admin/content/articles"
          className="text-2xs text-[var(--content-muted)] hover:text-[var(--content)]"
        >
          ← Journal
        </Link>
        <h1 className="mt-1 text-2xl tracking-tightest">New article</h1>
      </div>
      <ArticleEditor />
    </div>
  );
}
