import { expect, test } from "@playwright/test";

test("anonymous visitors only see preview lessons of a paid course", async ({ page }) => {
  await page.goto("/courses/build-ai-agents-live");
  const list = page.getByRole("list", { name: "Lessons" });
  await expect(list.getByRole("link")).toHaveCount(1);
  await expect(list.getByRole("link", { name: /course overview/i })).toBeVisible();
  await expect(page.getByText(/1 more lesson unlocks/i)).toBeVisible();
});

test("free courses are fully visible and lessons open in the player", async ({ page }) => {
  await page.goto("/courses/ai-foundations");
  const list = page.getByRole("list", { name: "Lessons" });
  await expect(list.getByRole("link")).toHaveCount(3);
  await list.getByRole("link", { name: /prompting that works/i }).click();
  await expect(page).toHaveURL(/lesson=/);
  await expect(page.getByRole("heading", { level: 3, name: "Prompting that works" })).toBeVisible();
});
