import { expect, test } from "@playwright/test";

test("home lists published courses and opens a course page", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const card = page.getByRole("link", { name: /AI Foundations/ }).first();
  await expect(card).toBeVisible();
  await card.click();
  await expect(page).toHaveURL(/\/courses\/ai-foundations$/);
  await expect(page.getByRole("heading", { level: 1, name: "AI Foundations" })).toBeVisible();
});

test("the catalog page lists every published course", async ({ page }) => {
  await page.goto("/courses");
  await expect(page.getByRole("link", { name: /AI Foundations/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Build AI Agents Live/ })).toBeVisible();
});

test("unknown course slugs return a real 404 with the not-found page", async ({ page }) => {
  const res = await page.goto("/courses/does-not-exist");
  expect(res!.status()).toBe(404);
  await expect(page.getByText(/couldn.t find that page/i)).toBeVisible();
});
