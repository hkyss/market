"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { AppError } from "@/modules/shared";
import { currentCart } from "@/modules/cart";
import { createGuestCustomer, currentCustomer } from "@/modules/identity";
import { placeOrder } from "./place-order";
import { DEFAULT_LOCALE as LOCALE } from "@/i18n";

const schema = z.object({
  email: z.string().email(),
  phone: z.string().max(40).optional(),
  recipientName: z.string().min(2).max(120),
  countryCode: z.string().length(2),
  region: z.string().max(120).optional(),
  city: z.string().min(1).max(120),
  postalCode: z.string().min(1).max(20),
  line1: z.string().min(1).max(200),
  line2: z.string().max(200).optional(),
  shippingMethodId: z.string().uuid(),
  customerNote: z.string().max(2000).optional()
});

export interface CheckoutState {
  readonly error?: string;
  readonly fieldErrors?: Readonly<Record<string, string>>;
}

function optional(value: FormDataEntryValue | null): string | undefined {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : undefined;
}

export async function placeOrderAction(
  _state: CheckoutState,
  formData: FormData
): Promise<CheckoutState> {
  const parsed = schema.safeParse({
    email: String(formData.get("email") ?? "").trim(),
    phone: optional(formData.get("phone")),
    recipientName: String(formData.get("recipientName") ?? "").trim(),
    countryCode: String(formData.get("countryCode") ?? "")
      .trim()
      .toUpperCase(),
    region: optional(formData.get("region")),
    city: String(formData.get("city") ?? "").trim(),
    postalCode: String(formData.get("postalCode") ?? "").trim(),
    line1: String(formData.get("line1") ?? "").trim(),
    line2: optional(formData.get("line2")),
    shippingMethodId: String(formData.get("shippingMethodId") ?? ""),
    customerNote: optional(formData.get("customerNote"))
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { error: "Please correct the highlighted fields.", fieldErrors };
  }

  const cart = await currentCart();
  if (!cart) return { error: "Your cart is empty." };

  // A guest gets a Customer without an account; registering later with the same
  // verified address adopts it.
  const existing = await currentCustomer();
  const customer =
    existing ??
    (await createGuestCustomer(parsed.data.email, {
      firstName: parsed.data.recipientName.split(" ")[0] ?? ""
    }));

  let placedNumber: string;
  try {
    const placed = await placeOrder({
      cart: { ...cart, customerId: customer.id },
      customerId: customer.id,
      email: parsed.data.email,
      shippingMethodId: parsed.data.shippingMethodId,
      shippingAddress: {
        recipientName: parsed.data.recipientName,
        countryCode: parsed.data.countryCode,
        city: parsed.data.city,
        postalCode: parsed.data.postalCode,
        line1: parsed.data.line1,
        ...(parsed.data.phone ? { phone: parsed.data.phone } : {}),
        ...(parsed.data.region ? { region: parsed.data.region } : {}),
        ...(parsed.data.line2 ? { line2: parsed.data.line2 } : {})
      },
      locale: LOCALE,
      ...(parsed.data.phone ? { phone: parsed.data.phone } : {}),
      ...(parsed.data.customerNote ? { customerNote: parsed.data.customerNote } : {})
    });
    placedNumber = placed.number;
  } catch (error) {
    if (error instanceof AppError) {
      return {
        error:
          error.code === "out_of_stock"
            ? "Someone bought the last one while you were checking out. Adjust the quantity and try again."
            : error.message
      };
    }
    throw error;
  }

  redirect(`/checkout/${placedNumber}`);
}
