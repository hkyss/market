/**
 * What a shopper is told about stock. The raw count never leaves the server in
 * any other form, so this function is the only place the number is disclosed —
 * and then only once it is small enough to be a reason to hurry.
 */
export type Availability =
  | { readonly state: "in_stock" }
  | { readonly state: "low_stock"; readonly remaining: number }
  | { readonly state: "out_of_stock" };

export function availabilityOf(stockQuantity: number, lowStockThreshold: number): Availability {
  const stock = Math.max(0, Math.trunc(stockQuantity));
  if (stock === 0) return { state: "out_of_stock" };
  if (stock <= lowStockThreshold) return { state: "low_stock", remaining: stock };
  return { state: "in_stock" };
}

export function isPurchasable(availability: Availability): boolean {
  return availability.state !== "out_of_stock";
}
