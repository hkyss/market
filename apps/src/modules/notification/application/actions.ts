"use server";

import { z } from "zod";
import { config } from "@/modules/shared";
import { currentCustomer } from "@/modules/identity";
import { forgetSubscription, pushConfigured, saveSubscription } from "../infrastructure/push";

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(2000),
  keys: z.object({ p256dh: z.string().min(1).max(500), auth: z.string().min(1).max(500) })
});

export interface PushSetup {
  readonly available: boolean;
  readonly publicKey: string;
}

/** The browser needs the public key to subscribe; the private one never leaves. */
export async function pushSetupAction(): Promise<PushSetup> {
  return {
    available: pushConfigured() && Boolean(await currentCustomer()),
    publicKey: config().VAPID_PUBLIC_KEY
  };
}

/**
 * A subscription belongs to a Customer, so notifications follow the account
 * rather than a device: signing in on a second browser adds a second row.
 */
export async function subscribeAction(raw: unknown): Promise<{ ok: boolean }> {
  const customer = await currentCustomer();
  if (!customer) return { ok: false };

  const parsed = subscriptionSchema.safeParse(raw);
  if (!parsed.success) return { ok: false };

  await saveSubscription(customer.id, parsed.data.endpoint, parsed.data.keys);
  return { ok: true };
}

export async function unsubscribeAction(endpoint: string): Promise<{ ok: boolean }> {
  const parsed = z.string().url().max(2000).safeParse(endpoint);
  if (!parsed.success) return { ok: false };
  await forgetSubscription(parsed.data);
  return { ok: true };
}
