import type { Metadata } from "next";
import { storeSettings } from "@/modules/settings";
import { CallbackDialog, ContactForm } from "@/modules/forms/ui";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";
import { Card } from "@/ui";

export const metadata: Metadata = {
  title: dictionary(LOCALE).nav.contact,
  description: "Where to find us, and how to reach a person."
};

export default async function ContactPage() {
  const copy = dictionary(LOCALE);
  const { contact } = await storeSettings();

  const structured = {
    "@context": "https://schema.org",
    "@type": "Store",
    name: contact.company,
    email: contact.email,
    telephone: contact.phone,
    address: { "@type": "PostalAddress", streetAddress: contact.addressLines.join(", ") }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl tracking-tightest sm:text-4xl">{copy.nav.contact}</h1>

      <div className="mt-12 grid gap-10 md:grid-cols-2">
        <div className="flex flex-col gap-6">
          <Card>
            <h2 className="mb-3 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
              {contact.company}
            </h2>
            <address className="flex flex-col gap-1 text-sm not-italic">
              {contact.addressLines.map((line) => (
                <span key={line} className="text-[var(--content-muted)]">
                  {line}
                </span>
              ))}
              <a href={`mailto:${contact.email}`} className="mt-2 hover:text-[var(--accent)]">
                {contact.email}
              </a>
              {contact.phone ? (
                <a
                  href={`tel:${contact.phone.replace(/\s/g, "")}`}
                  className="hover:text-[var(--accent)]"
                >
                  {contact.phone}
                </a>
              ) : null}
            </address>
          </Card>

          {contact.hours.length > 0 ? (
            <Card>
              <h2 className="mb-3 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
                Opening hours
              </h2>
              <dl className="flex flex-col gap-1.5 text-sm">
                {contact.hours.map((entry) => (
                  <div key={entry.days} className="flex justify-between gap-4">
                    <dt className="text-[var(--content-muted)]">{entry.days}</dt>
                    <dd className="tabular-nums">
                      {entry.open}–{entry.close}
                    </dd>
                  </div>
                ))}
              </dl>
            </Card>
          ) : null}

          <div>
            <CallbackDialog
              labels={{
                trigger: "Request a callback",
                title: "Request a callback",
                name: copy.forms.name,
                phone: copy.forms.phone,
                send: copy.forms.send,
                sent: copy.forms.sent,
                failed: copy.forms.failed
              }}
            />
          </div>
        </div>

        <Card padding="lg">
          <h2 className="mb-5 text-lg tracking-tightest">Send a message</h2>
          <ContactForm
            labels={{
              name: copy.forms.name,
              email: copy.forms.email,
              phone: copy.forms.phone,
              message: copy.forms.message,
              send: copy.forms.send,
              sent: copy.forms.sent,
              failed: copy.forms.failed,
              optional: copy.common.optional
            }}
          />
        </Card>
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structured) }}
      />
    </div>
  );
}
