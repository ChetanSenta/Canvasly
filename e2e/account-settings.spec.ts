import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, colorScheme: "light" });

test("home and dashboard share a theme preference, and a user can delete their account", async ({ page, baseURL }) => {
  const headers = { origin: new URL(baseURL!).origin };
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Dark mode" });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");

  const signUp = await page.request.post("/api/auth/sign-up/email", {
    headers,
    data: { name: "Deletion Test", email: `${randomUUID()}@example.test`, password: "CanvaslyTest123!" },
  });
  expect(signUp.ok()).toBeTruthy();

  try {
    const board = await page.request.post("/api/rooms", { headers, data: { visibility: "public-link" } });
    expect(board.status()).toBe(201);
    const { room: { id } } = await board.json();
    await page.goto("/dashboard");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await toggle.click();
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);

    const account = page.getByRole("button", { name: /account menu for Deletion Test/ });
    await account.click();
    await page.getByRole("menuitem", { name: "Delete account" }).click();
    const dialog = page.getByRole("dialog", { name: "Delete your account?" });
    const confirm = dialog.getByRole("button", { name: "Delete account" });
    await expect(confirm).toBeDisabled();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(account).toBeFocused();

    await account.click();
    await page.getByRole("menuitem", { name: "Delete account" }).click();
    await dialog.getByLabel("Type DELETE to confirm").fill("DELETE");
    await confirm.click();
    await expect(page).toHaveURL(new URL("/", baseURL).href);
    await expect(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    const room = await page.request.get(`/api/rooms/${id}/snapshot`);
    expect(room.status()).toBe(404);
  } finally {
    // Reap the disposable test user if an assertion failed before confirmation.
    const session = await page.request.get("/api/auth/get-session");
    if (await session.json()) await page.request.post("/api/auth/delete-user", { headers, data: {} });
  }
});
