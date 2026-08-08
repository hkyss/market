import { expect, test, type Page } from "@playwright/test";

async function addFirstVariantToCart(page: Page, slug: string): Promise<void> {
  await page.goto(`/product/${slug}`);
  const add = page.getByRole("button", { name: "Add to cart" });
  await expect(add).toBeEnabled();
  await add.click();
  // The confirmation only appears once the server action has returned, which is
  // what makes the cart safe to visit.
  await expect(page.getByRole("button", { name: "Added to cart" })).toBeVisible({
    timeout: 15_000
  });
}

/**
 * The one path where a failure costs money: find a product, add it, price it,
 * and place the order. Everything else has cheaper coverage.
 */
test("a guest can buy a product end to end", async ({ page }) => {
  await page.goto("/catalog/electric-guitars");
  await expect(page.getByRole("heading", { level: 1, name: "Electric Guitars" })).toBeVisible();

  await page.getByRole("link", { name: "Player II Stratocaster" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Player II Stratocaster");

  const add = page.getByRole("button", { name: "Add to cart" });
  await expect(add).toBeEnabled();
  await add.click();
  await expect(page.getByRole("button", { name: "Added to cart" })).toBeVisible({
    timeout: 15_000
  });

  await page.goto("/cart");
  await expect(page.getByRole("link", { name: "Player II Stratocaster" })).toBeVisible();
  await expect(page.getByText("$899.00").first()).toBeVisible();

  await page.getByRole("link", { name: "Checkout" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Checkout" })).toBeVisible();

  await page.getByLabel("Email").fill("e2e.buyer@example.com");
  await page.getByLabel("Name", { exact: true }).fill("E2E Buyer");
  await page.getByLabel("City").fill("Portland");
  await page.getByLabel("Postal code").fill("97209");
  await page.getByLabel("Address", { exact: true }).fill("48 Foundry Street");

  await page.getByRole("button", { name: "Place order" }).click();

  await expect(page.getByText("Order placed")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/^Order R-/);
});

test("the cart gets the variant that was picked, not the cheapest one", async ({ page }) => {
  await page.goto("/product/player-ii-stratocaster");
  await page.getByRole("radio", { name: "FEN-P2ST-OW olympic-white" }).click();

  const add = page.getByRole("button", { name: "Add to cart" });
  await expect(add).toBeEnabled();
  await add.click();
  await expect(page.getByRole("button", { name: "Added to cart" })).toBeVisible({
    timeout: 15_000
  });

  await page.goto("/cart");
  await expect(page.getByText("SKU FEN-P2ST-OW")).toBeVisible();
  await expect(page.getByText("SKU FEN-P2ST-SB")).toHaveCount(0);
});

test("an out-of-stock variant is offered as a notification, not a sale", async ({ page }) => {
  await page.goto("/product/pacifica-612-vii");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Pacifica 612VII");
  // Stock remains on other finishes, so the product is still sellable.
  await expect(page.getByRole("button", { name: "Add to cart" })).toBeVisible();
  await expect(page.getByText("Out of stock").first()).toBeVisible();

  // Picking the finish that has none swaps the sale for a notification.
  await page.getByRole("radio", { name: "YAM-P612-NA natural" }).click();
  await expect(page.getByRole("button", { name: "Notify me when available" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add to cart" })).toHaveCount(0);
});

test("an unknown promo code is rejected and leaves the total alone", async ({ page }) => {
  await addFirstVariantToCart(page, "regular-slinky-nickel");
  await page.goto("/cart");

  const total = page.getByRole("definition").last();
  await expect(total).toBeVisible();
  const totalBefore = await total.innerText();

  await page.getByLabel("Promo code").fill("NOT-A-CODE");
  await page.getByRole("button", { name: "Apply" }).click();

  await expect(page.getByText("That code is not valid right now.")).toBeVisible({
    timeout: 15_000
  });
  await expect(page.getByRole("definition").last()).toHaveText(totalBefore);
});

test("a valid promo code reduces the total", async ({ page }) => {
  await addFirstVariantToCart(page, "les-paul-standard-60s");
  await page.goto("/cart");

  await page.getByLabel("Promo code").fill("WELCOME50");
  await page.getByRole("button", { name: "Apply" }).click();

  await expect(page.getByText("WELCOME50")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("-$50.00")).toBeVisible();
});
