import type { Metadata } from "next";
import { TradeInForm } from "@/modules/forms/ui";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";
import { Card } from "@/ui";

export const metadata: Metadata = {
  title: dictionary(LOCALE).tradeIn.title,
  description: "Send us what you no longer play and we will quote against it."
};

export default function TradeInPage() {
  const copy = dictionary(LOCALE);

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl tracking-tightest sm:text-4xl">{copy.tradeIn.title}</h1>
      <p className="prose-measure mt-3 text-sm text-[var(--content-muted)]">{copy.tradeIn.intro}</p>

      <Card padding="lg" className="mt-10">
        <TradeInForm
          labels={{
            name: copy.forms.name,
            email: copy.forms.email,
            phone: copy.forms.phone,
            instrument: copy.tradeIn.instrument,
            condition: copy.tradeIn.condition,
            message: copy.forms.message,
            send: copy.forms.send,
            sent: copy.forms.sent,
            failed: copy.forms.failed,
            optional: copy.common.optional,
            conditions: copy.tradeIn.conditions
          }}
        />
      </Card>
    </div>
  );
}
