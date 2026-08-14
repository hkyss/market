import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findPage } from "@/modules/content";
import { DEFAULT_LOCALE as LOCALE } from "@/i18n";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = await findPage(slug, LOCALE);
  if (!page) return {};
  return {
    title: page.seoTitle ?? page.title,
    description: page.seoDescription,
    alternates: { canonical: `/page/${page.slug}` }
  };
}

export default async function InformationPage({ params }: PageProps) {
  const { slug } = await params;
  const page = await findPage(slug, LOCALE);
  if (!page) notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl tracking-tightest sm:text-4xl">{page.title}</h1>
      <div className="prose-measure mt-8 whitespace-pre-line text-sm leading-relaxed text-[var(--content-muted)]">
        {page.body}
      </div>
    </div>
  );
}
