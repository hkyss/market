"use client";

import { useActionState } from "react";
import { Button, Field, Input, Textarea } from "@/ui";
import { placeOrderAction, type CheckoutState } from "../application/checkout-action";

export interface ShippingChoice {
  id: string;
  name: string;
  description?: string;
  priceLabel: string;
  days?: string;
}

export interface CheckoutFormProps {
  shippingChoices: readonly ShippingChoice[];
  defaultEmail?: string;
  labels: {
    contact: string;
    delivery: string;
    placeOrder: string;
    email: string;
    phone: string;
    name: string;
    country: string;
    region: string;
    city: string;
    postalCode: string;
    line1: string;
    line2: string;
    note: string;
    optional: string;
  };
}

const INITIAL: CheckoutState = {};

export function CheckoutForm({ shippingChoices, defaultEmail, labels }: CheckoutFormProps) {
  const [state, action, pending] = useActionState(placeOrderAction, INITIAL);
  const error = (field: string): string | undefined => state.fieldErrors?.[field];

  return (
    <form action={action} className="flex flex-col gap-10">
      <section className="flex flex-col gap-4">
        <h2 className="text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
          {labels.contact}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={labels.email}
            required
            {...(error("email") ? { error: error("email") } : {})}
          >
            {(props) => (
              <Input {...props} name="email" type="email" defaultValue={defaultEmail} required />
            )}
          </Field>
          <Field label={labels.phone} hint={labels.optional}>
            {(props) => <Input {...props} name="phone" type="tel" />}
          </Field>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
          {labels.delivery}
        </h2>
        <Field
          label={labels.name}
          required
          {...(error("recipientName") ? { error: error("recipientName") } : {})}
        >
          {(props) => <Input {...props} name="recipientName" required />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={labels.country}
            required
            hint="Two-letter code"
            {...(error("countryCode") ? { error: error("countryCode") } : {})}
          >
            {(props) => (
              <Input {...props} name="countryCode" defaultValue="US" maxLength={2} required />
            )}
          </Field>
          <Field label={labels.region} hint={labels.optional}>
            {(props) => <Input {...props} name="region" />}
          </Field>
          <Field label={labels.city} required {...(error("city") ? { error: error("city") } : {})}>
            {(props) => <Input {...props} name="city" required />}
          </Field>
          <Field
            label={labels.postalCode}
            required
            {...(error("postalCode") ? { error: error("postalCode") } : {})}
          >
            {(props) => <Input {...props} name="postalCode" required />}
          </Field>
        </div>
        <Field label={labels.line1} required {...(error("line1") ? { error: error("line1") } : {})}>
          {(props) => <Input {...props} name="line1" required />}
        </Field>
        <Field label={labels.line2} hint={labels.optional}>
          {(props) => <Input {...props} name="line2" />}
        </Field>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Shipping method</legend>
          {shippingChoices.map((choice, index) => (
            <label
              key={choice.id}
              className="flex cursor-pointer items-center gap-3 rounded-md border border-[var(--line)] px-3 py-2.5 text-sm has-[:checked]:border-[var(--accent)]"
            >
              <input
                type="radio"
                name="shippingMethodId"
                value={choice.id}
                defaultChecked={index === 0}
                required
                className="accent-[var(--accent)]"
              />
              <span className="flex-1">
                {choice.name}
                {choice.days ? (
                  <span className="ml-2 text-2xs text-[var(--content-subtle)]">{choice.days}</span>
                ) : null}
              </span>
              <span className="tabular-nums">{choice.priceLabel}</span>
            </label>
          ))}
        </fieldset>

        <Field label={labels.note} hint={labels.optional}>
          {(props) => <Textarea {...props} name="customerNote" rows={3} />}
        </Field>
      </section>

      {state.error ? (
        <p role="alert" className="text-sm text-[var(--color-critical)]">
          {state.error}
        </p>
      ) : null}

      <Button type="submit" size="lg" disabled={pending}>
        {labels.placeOrder}
      </Button>
    </form>
  );
}
