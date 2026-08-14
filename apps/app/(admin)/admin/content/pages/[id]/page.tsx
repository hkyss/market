import Link from "next/link";
import { notFound } from "next/navigation";
import { adminPage, deletePageAction } from "@/modules/admin";
import { DeleteContentButton, PageEditor } from "@/modules/admin/ui";
import { Badge } from "@/ui";
import { DEFAULT_LOCALE as LOCALE } from "@/i18n";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EditInformationPage({ params }: PageProps) {
  const { id } = await params;
  const page = await adminPage(id, LOCALE);
  if (!page) notFound();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href="/admin/content/pages"
          className="text-2xs text-[var(--content-muted)] hover:text-[var(--content)]"
        >
          ← Information pages
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl tracking-tightest">{page.title}</h1>
          <Badge tone={page.state === "published" ? "positive" : "caution"}>{page.state}</Badge>
        </div>
      </div>
      <PageEditor
        page={page}
        footer={<DeleteContentButton action={deletePageAction} id={page.id} label="Delete page" />}
      />
    </div>
  );
}
