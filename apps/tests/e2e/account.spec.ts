import { expect, test, type Page } from "@playwright/test";

function uniqueEmail(): string {
  return `e2e.${Math.random().toString(36).slice(2, 10)}@example.com`;
}

async function register(page: Page, email: string): Promise<void> {
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("E2E Shopper");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a-long-enough-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/account", { timeout: 20_000 });
}

test("registering signs the shopper straight into their account", async ({ page }) => {
  const email = uniqueEmail();
  await register(page, email);

  await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByText("Points balance")).toBeVisible();
  await expect(page.getByText("No orders yet")).toBeVisible();
});

test("the back office is closed to a shopper", async ({ page }) => {
  await register(page, uniqueEmail());

  await page.goto("/admin");
  // A shopper is sent to the storefront root, not to the dashboard.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gear that earns its place");
});

test("the back office is closed to anonymous visitors", async ({ page }) => {
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(/\/sign-in$/);
});
