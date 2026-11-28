import { expect, test } from "@playwright/test";

test("room access, viewer write protection, and saved text survive reload", async ({ page, browser, baseURL }) => {
  const headers = { origin: new URL(baseURL!).origin };
  const response = await page.request.post("/api/rooms", { headers, data: { visibility: "private" } });
  expect(response.status()).toBe(201);
  const { room: { id, name } } = await response.json();
  expect(name).toBe(`Board ${id.toUpperCase()}`);
  const viewer = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const snapshot = `/api/rooms/${id}/snapshot`;

  try {
    expect((await viewer.request.get(new URL(snapshot, baseURL).href)).status()).toBe(403);
    const member = await page.request.post(`/api/rooms/${id}/members`, {
      headers, data: { email: "viewer@liveboard.dev", role: "viewer" },
    });
    expect(member.ok()).toBeTruthy();

    await page.goto(`/r/${id}`);
    const canvas = page.getByLabel("Whiteboard canvas", { exact: true });
    await canvas.press("t");
    await canvas.press("Enter");
    const editor = page.getByRole("textbox", { name: "Text editor" });
    await editor.fill("Saved board text");
    const saved = page.waitForResponse((response) => response.url().endsWith(snapshot) && response.request().method() === "PUT" && response.ok());
    await editor.press("Escape");
    await saved;
    await page.reload();
    await expect(canvas.getByRole("option")).toContainText("Saved board text");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

    const viewerPage = await viewer.newPage();
    await viewerPage.goto(new URL("/login", baseURL).href);
    await viewerPage.getByLabel("Email", { exact: true }).fill("viewer@liveboard.dev");
    await viewerPage.getByLabel("Password", { exact: true }).fill("password123");
    await viewerPage.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(viewerPage.getByRole("heading", { name: "My boards" })).toBeVisible();
    await viewerPage.goto(new URL(`/r/${id}`, baseURL).href);
    await expect(viewerPage.getByRole("button", { name: "Rectangle (R)", exact: true })).toBeDisabled();
    await expect(viewerPage.getByRole("option")).toContainText("Saved board text");
    expect((await viewerPage.request.put(new URL(snapshot, baseURL).href, { headers, data: { state: [] } })).status()).toBe(403);
  } finally {
    await viewer.close();
    expect((await page.request.delete(`/api/rooms/${id}`, { headers })).ok()).toBeTruthy();
  }
});

test("health response and security headers", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBeTruthy();
  expect(await response.json()).toEqual({ status: "ok" });
  expect(response.headers()["cache-control"]).toBe("no-store");
  expect(response.headers()["x-frame-options"]).toBe("DENY");
});
