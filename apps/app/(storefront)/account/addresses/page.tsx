import { addressesFor, currentCustomer } from "@/modules/identity";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";
import { Badge, Card, EmptyState } from "@/ui";

export default async function AccountAddressesPage() {
  const copy = dictionary(LOCALE);
  const customer = await currentCustomer();
  const addresses = customer ? await addressesFor(customer.id) : [];

  return (
    <section>
      <h2 className="mb-4 text-lg tracking-tightest">{copy.account.addresses}</h2>
      {addresses.length === 0 ? (
        <EmptyState
          title="No saved addresses"
          description="An address is saved the first time you complete an order."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {addresses.map((address) => (
            <Card key={address.id}>
              <div className="mb-2 flex items-center gap-2">
                <Badge>{address.kind}</Badge>
                {address.isDefault ? <Badge tone="accent">Default</Badge> : null}
              </div>
              <address className="text-sm not-italic text-[var(--content-muted)]">
                {address.recipientName}
                <br />
                {address.line1}
                {address.line2 ? (
                  <>
                    <br />
                    {address.line2}
                  </>
                ) : null}
                <br />
                {address.city}, {address.postalCode}
                <br />
                {address.countryCode}
              </address>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
