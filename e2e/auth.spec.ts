import { expect, test } from "@playwright/test";
import { signInNewUser } from "./helpers";

test("anonymous users are redirected from /dashboard to /login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("magic link sign-in lands on the dashboard and creates a profile", async ({ page }) => {
  const email = await signInNewUser(page);
  // Shown from the profile row created by the signup trigger.
  await expect(page.getByText(email)).toBeVisible();

  await page.getByRole("button", { name: /sign out/i }).click();
  await expect(page).toHaveURL(/localhost:3100\/$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});
