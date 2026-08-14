import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { categoryFilterConfig } from "@/modules/admin";
import { CategoryFilterEditor } from "@/modules/admin/ui";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const config = await categoryFilterConfig(id, LOCALE);
  return {
    title: config?.categoryName ?? "Category",
    robots: { index: false, follow: false }
  };
}

export default async function AdminCategoryPage({ params }: PageProps) {
  const { id } = await params;
  const config = await categoryFilterConfig(id, LOCALE);
  if (!config) notFound();

  const copy = dictionary(LOCALE);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href="/admin/categories"
          className="text-2xs text-[var(--content-muted)] hover:text-[var(--content)]"
        >
          ← {copy.admin.categories}
        </Link>
        <h1 className="mt-1 text-2xl tracking-tightest">{config.categoryName}</h1>
      </div>
      <CategoryFilterEditor config={config} />
    </div>
  );
}
