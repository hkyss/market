import type { Metadata } from "next";
import { faqGroups } from "@/modules/content";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";
import { EmptyState } from "@/ui";

export const metadata: Metadata = {
  title: dictionary(LOCALE).nav.faq,
  description: "Answers to the questions we are asked most often."
};

export default async function FaqPage() {
  const copy = dictionary(LOCALE);
  const groups = await faqGroups(LOCALE);

  const structured = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: groups.flatMap((group) =>
      group.entries.map((entry) => ({
        "@type": "Question",
        name: entry.question,
        acceptedAnswer: { "@type": "Answer", text: entry.answer }
      }))
    )
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl tracking-tightest sm:text-4xl">{copy.nav.faq}</h1>

      {groups.length === 0 ? (
        <div className="mt-10">
          <EmptyState title="No questions published yet" />
        </div>
      ) : (
        <div className="mt-12 flex flex-col gap-12">
          {groups.map((group) => (
            <section key={group.id}>
              <h2 className="mb-4 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
                {group.name}
              </h2>
              <dl className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
                {group.entries.map((entry) => (
                  <div key={entry.id} className="py-5">
                    <dt className="text-sm font-medium">{entry.question}</dt>
                    <dd className="prose-measure mt-2 text-sm text-[var(--content-muted)]">
                      {entry.answer}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      )}

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structured) }}
      />
    </div>
  );
}
