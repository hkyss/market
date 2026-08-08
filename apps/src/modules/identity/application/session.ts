import { headers } from "next/headers";
import { cache } from "react";
import { AppError } from "@/modules/shared";
import { auth } from "../infrastructure/auth";
import { claimGuestCustomers, type CustomerRecord } from "../infrastructure/customer-repository";

export type UserRole = "customer" | "staff" | "admin";

export interface Viewer {
  readonly userId: string;
  readonly email: string;
  readonly name: string;
  readonly role: UserRole;
  readonly emailVerified: boolean;
}

/** Deduplicated per request so a page and its layout do not both hit the store. */
export const currentViewer = cache(async (): Promise<Viewer | undefined> => {
  const result = await auth.api.getSession({ headers: await headers() });
  if (!result?.user) return undefined;
  const user = result.user as typeof result.user & { role?: UserRole };
  return {
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role ?? "customer",
    emailVerified: user.emailVerified
  };
});

export const currentCustomer = cache(async (): Promise<CustomerRecord | undefined> => {
  const viewer = await currentViewer();
  if (!viewer) return undefined;
  return claimGuestCustomers(viewer.userId, viewer.email, viewer.emailVerified);
});

export function isStaff(viewer: Viewer | undefined): boolean {
  return viewer?.role === "staff" || viewer?.role === "admin";
}

export async function requireCustomer(): Promise<CustomerRecord> {
  const customer = await currentCustomer();
  if (!customer) throw AppError.unauthenticated();
  return customer;
}

export async function requireStaff(): Promise<Viewer> {
  const viewer = await currentViewer();
  if (!isStaff(viewer)) throw AppError.forbidden("Staff access required");
  return viewer as Viewer;
}
