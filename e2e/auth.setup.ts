import { expect, test } from "@playwright/test";

test("sign in as the board owner", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(process.env.PLAYWRIGHT_EMAIL ?? "demo@liveboard.dev");
  await page.getByLabel("Password", { exact: true }).fill(process.env.PLAYWRIGHT_PASSWORD ?? "password123");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "My boards" })).toBeVisible();
  await page.context().storageState({ path: "e2e/.auth/owner.json" });
});
