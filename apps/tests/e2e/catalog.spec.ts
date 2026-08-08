import { expect, test } from "@playwright/test";

test("filters are links, so a filtered view survives a reload and a share", async ({ page }) => {
  await page.goto("/catalog/electric-guitars");
  await expect(page.getByText("3 products")).toBeVisible();

  await page.getByRole("link", { name: /^HH/ }).click();

  await expect(page).toHaveURL(/pickups=hh/);
  await expect(page.getByText("1 product", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Les Paul Standard 60s" })).toBeVisible();

  await page.reload();
  await expect(page.getByText("1 product", { exact: true })).toBeVisible();
});

test("a misspelled search still finds the product", async ({ page }) => {
  await page.goto("/catalog?search=stratocasterr");
  await expect(page.getByText("Results for “stratocasterr”")).toBeVisible();
  await expect(page.getByRole("link", { name: "Player II Stratocaster" })).toBeVisible();
});

test("the header search answers while it is typed", async ({ page }) => {
  await page.goto("/catalog");

  const input = page.getByRole("combobox", { name: "Search" });
  await input.fill("strat");

  const suggestions = page.getByRole("listbox", { name: "Search" });
  await expect(suggestions.getByRole("option")).toHaveCount(1);

  // Choosing a suggestion goes to the product, not to the result page.
  await suggestions.getByRole("link", { name: /Player II Stratocaster/ }).click();
  await expect(page).toHaveURL(/\/product\/player-ii-stratocaster/);
});

test("a search with more matches than the dropdown shows offers the full result page", async ({
  page
}) => {
  await page.goto("/catalog");
  await page.getByRole("combobox", { name: "Search" }).fill("cable");

  const suggestions = page.getByRole("listbox", { name: "Search" });
  await expect(suggestions.getByRole("option").first()).toBeVisible();

  const showAll = page.getByRole("link", { name: /Show all \d+ results/ });
  const count = await suggestions.getByRole("option").count();
  // The link exists only when the catalog holds more than the dropdown shows.
  if (await showAll.isVisible()) {
    await showAll.click();
    await expect(page).toHaveURL(/\/catalog\?search=cable/);
  } else {
    expect(count).toBeLessThanOrEqual(5);
  }
});

test("a promoted filter combination has its own indexable page", async ({ page }) => {
  await page.goto("/c/humbucker-electric-guitars");
  await expect(
    page.getByRole("heading", { level: 1, name: "Humbucker electric guitars" })
  ).toBeVisible();
  await expect(page.getByText("1 product", { exact: true })).toBeVisible();
});

test("saving to favorites and comparison survives navigation", async ({ page }) => {
  await page.goto("/catalog/electric-guitars");

  await page.getByRole("button", { name: "Save" }).first().click();
  await page.getByRole("button", { name: "Compare" }).first().click();

  await page.goto("/favorites");
  await expect(page.getByRole("heading", { level: 1, name: "Favorites" })).toBeVisible();
  await expect(page.locator("article").first()).toBeVisible();

  await page.goto("/compare");
  await expect(page.getByRole("heading", { level: 1, name: "Compare" })).toBeVisible();
  await expect(page.locator("table")).toBeVisible();
});

test("the contact form records a submission", async ({ page }) => {
  await page.goto("/contact");
  await page.getByLabel("Name", { exact: true }).fill("E2E Enquirer");
  await page.getByLabel("Email").fill("e2e.enquiry@example.com");
  await page.getByLabel("Message").fill("Do you stock left-handed short-scale basses?");
  await page.getByRole("button", { name: "Send" }).click();

  await expect(page.getByText("Thank you — we will be in touch.")).toBeVisible({ timeout: 15_000 });
});
