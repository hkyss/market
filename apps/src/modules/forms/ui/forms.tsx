"use client";

import { useState } from "react";
import { Bell, MessageSquare, TrendingDown } from "lucide-react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogTrigger,
  Field,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea
} from "@/ui";
import { FormShell } from "./form-shell";

export interface ContactLabels {
  name: string;
  email: string;
  phone: string;
  message: string;
  send: string;
  sent: string;
  failed: string;
  optional: string;
}

export function ContactForm({ labels }: { labels: ContactLabels }) {
  return (
    <FormShell
      type="contact"
      submitLabel={labels.send}
      sentLabel={labels.sent}
      failedLabel={labels.failed}
    >
      {(error) => (
        <>
          <Field label={labels.name} required {...(error("name") ? { error: error("name") } : {})}>
            {(props) => <Input {...props} name="name" autoComplete="name" />}
          </Field>
          <Field
            label={labels.email}
            required
            {...(error("email") ? { error: error("email") } : {})}
          >
            {(props) => <Input {...props} name="email" type="email" autoComplete="email" />}
          </Field>
          <Field label={labels.phone} hint={labels.optional}>
            {(props) => <Input {...props} name="phone" type="tel" autoComplete="tel" />}
          </Field>
          <Field
            label={labels.message}
            required
            {...(error("message") ? { error: error("message") } : {})}
          >
            {(props) => <Textarea {...props} name="message" rows={5} />}
          </Field>
        </>
      )}
    </FormShell>
  );
}

export interface CallbackLabels {
  name: string;
  phone: string;
  send: string;
  sent: string;
  failed: string;
  trigger: string;
  title: string;
}

export function CallbackDialog({ labels }: { labels: CallbackLabels }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">{labels.trigger}</Button>
      </DialogTrigger>
      <DialogContent title={labels.title}>
        <FormShell
          type="callback"
          submitLabel={labels.send}
          sentLabel={labels.sent}
          failedLabel={labels.failed}
        >
          {(error) => (
            <>
              <Field
                label={labels.name}
                required
                {...(error("name") ? { error: error("name") } : {})}
              >
                {(props) => <Input {...props} name="name" autoComplete="name" />}
              </Field>
              <Field
                label={labels.phone}
                required
                {...(error("phone") ? { error: error("phone") } : {})}
              >
                {(props) => <Input {...props} name="phone" type="tel" autoComplete="tel" />}
              </Field>
            </>
          )}
        </FormShell>
      </DialogContent>
    </Dialog>
  );
}

export interface ProductQuestionLabels {
  trigger: string;
  title: string;
  name: string;
  email: string;
  message: string;
  send: string;
  sent: string;
  failed: string;
}

export function ProductQuestionDialog({
  productSlug,
  labels
}: {
  productSlug: string;
  labels: ProductQuestionLabels;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="lg" variant="outline">
          <MessageSquare />
          {labels.trigger}
        </Button>
      </DialogTrigger>
      <DialogContent title={labels.title}>
        <FormShell
          type="product_question"
          submitLabel={labels.send}
          sentLabel={labels.sent}
          failedLabel={labels.failed}
          hidden={{ productSlug }}
        >
          {(error) => (
            <>
              <Field
                label={labels.name}
                required
                {...(error("name") ? { error: error("name") } : {})}
              >
                {(props) => <Input {...props} name="name" autoComplete="name" />}
              </Field>
              <Field
                label={labels.email}
                required
                {...(error("email") ? { error: error("email") } : {})}
              >
                {(props) => <Input {...props} name="email" type="email" autoComplete="email" />}
              </Field>
              <Field
                label={labels.message}
                required
                {...(error("message") ? { error: error("message") } : {})}
              >
                {(props) => <Textarea {...props} name="message" rows={4} />}
              </Field>
            </>
          )}
        </FormShell>
      </DialogContent>
    </Dialog>
  );
}

export interface BackInStockLabels {
  trigger: string;
  title: string;
  email: string;
  send: string;
  sent: string;
  failed: string;
}

export function BackInStockDialog({
  variantSku,
  labels
}: {
  variantSku: string;
  labels: BackInStockLabels;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="lg">
          <Bell />
          {labels.trigger}
        </Button>
      </DialogTrigger>
      <DialogContent title={labels.title}>
        <FormShell
          type="back_in_stock"
          submitLabel={labels.send}
          sentLabel={labels.sent}
          failedLabel={labels.failed}
          hidden={{ variantSku }}
        >
          {(error) => (
            <Field
              label={labels.email}
              required
              {...(error("email") ? { error: error("email") } : {})}
            >
              {(props) => <Input {...props} name="email" type="email" autoComplete="email" />}
            </Field>
          )}
        </FormShell>
      </DialogContent>
    </Dialog>
  );
}

export interface TradeInLabels {
  name: string;
  email: string;
  phone: string;
  instrument: string;
  condition: string;
  message: string;
  send: string;
  sent: string;
  failed: string;
  optional: string;
  conditions: Readonly<Record<"mint" | "good" | "playable" | "project", string>>;
}

/**
 * The same shape as the back-in-stock request, and deliberately a separate
 * form type: a shopper waiting for a restock and one waiting for a discount
 * want different news, and closing one must not close the other.
 */
export function PriceDropDialog({
  variantSku,
  labels
}: {
  variantSku: string;
  labels: BackInStockLabels;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="lg">
          <TrendingDown />
          {labels.trigger}
        </Button>
      </DialogTrigger>
      <DialogContent title={labels.title}>
        <FormShell
          type="price_drop"
          submitLabel={labels.send}
          sentLabel={labels.sent}
          failedLabel={labels.failed}
          hidden={{ variantSku }}
        >
          {(error) => (
            <Field
              label={labels.email}
              required
              {...(error("email") ? { error: error("email") } : {})}
            >
              {(props) => <Input {...props} name="email" type="email" autoComplete="email" />}
            </Field>
          )}
        </FormShell>
      </DialogContent>
    </Dialog>
  );
}

export function TradeInForm({ labels }: { labels: TradeInLabels }) {
  const [condition, setCondition] = useState("good");

  return (
    <FormShell
      type="trade_in"
      submitLabel={labels.send}
      sentLabel={labels.sent}
      failedLabel={labels.failed}
    >
      {(error) => (
        <>
          <input type="hidden" name="condition" value={condition} />
          <Field label={labels.name} required {...(error("name") ? { error: error("name") } : {})}>
            {(props) => <Input {...props} name="name" autoComplete="name" />}
          </Field>
          <Field
            label={labels.email}
            required
            {...(error("email") ? { error: error("email") } : {})}
          >
            {(props) => <Input {...props} name="email" type="email" autoComplete="email" />}
          </Field>
          <Field label={labels.phone} hint={labels.optional}>
            {(props) => <Input {...props} name="phone" type="tel" />}
          </Field>
          <Field
            label={labels.instrument}
            required
            {...(error("instrument") ? { error: error("instrument") } : {})}
          >
            {(props) => <Input {...props} name="instrument" />}
          </Field>
          <Field label={labels.condition} required>
            {() => (
              <Select value={condition} onValueChange={setCondition}>
                <SelectTrigger aria-label={labels.condition}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(labels.conditions).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Field>
          <Field label={labels.message} hint={labels.optional}>
            {(props) => <Textarea {...props} name="message" rows={4} />}
          </Field>
        </>
      )}
    </FormShell>
  );
}
