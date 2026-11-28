import { defineConfig } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL, browserName: "chromium", reducedMotion: "reduce" },
  projects: [
    { name: "auth", testMatch: "**/auth.setup.ts" },
    {
      name: "chromium",
      testMatch: "**/*.spec.ts",
      dependencies: ["auth"],
      use: { storageState: "e2e/.auth/owner.json" },
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL ? undefined : {
    command: "npm run dev -- --hostname localhost",
    url: baseURL,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
