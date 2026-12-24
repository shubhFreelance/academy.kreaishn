import { defineConfig, devices } from "@playwright/test";

// Own port so a dev server (or another app) on :3000 is never mistaken for the app under test.
const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  // Several specs share one production server; give navigations under parallel load some room.
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: BASE_URL, trace: "on-first-retry" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: false,
    env: { NEXT_PUBLIC_SITE_URL: BASE_URL },
    timeout: 240_000,
  },
});
