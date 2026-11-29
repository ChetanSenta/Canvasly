import { expect, test } from "@playwright/test";

test("canvas tool cursors, transform handles and temporary panning", async ({ page, baseURL }, testInfo) => {
  const headers = { origin: new URL(baseURL!).origin };
  const response = await page.request.post("/api/rooms", { headers, data: { visibility: "private" } });
  expect(response.status()).toBe(201);
  const { room: { id } } = await response.json();

  try {
    await page.goto(`/r/${id}`);
    const canvas = page.getByLabel("Whiteboard canvas", { exact: true });
    const stage = page.locator(".konvajs-content");
    const stageContainer = stage.locator("..");
    await expect(stage).toBeVisible();
    await canvas.focus();
    await page.mouse.move(390, 260);

    const shortcuts = [
      ["h", "grab"], ["r", "crosshair"], ["d", "crosshair"], ["o", "crosshair"],
      ["a", "crosshair"], ["l", "crosshair"], ["p", /svg.*5 27/],
      ["e", /svg.*16 16/], ["t", "text"], ["i", "crosshair"], ["v", "default"],
    ] as const;
    for (const [key, cursor] of shortcuts) {
      await page.keyboard.press(key);
      await expect(stageContainer).toHaveCSS("cursor", cursor);
      await expect(stage).toHaveCSS("cursor", cursor);
    }

    await page.keyboard.press("r");
    await page.keyboard.down("Space");
    await expect(stage).toHaveCSS("cursor", "grab");
    await page.mouse.down();
    await expect(stage).toHaveCSS("cursor", "grabbing");
    await page.mouse.up();
    await expect(stage).toHaveCSS("cursor", "grab");
    await page.keyboard.up("Space");
    await expect(stage).toHaveCSS("cursor", "crosshair");

    await page.mouse.move(390, 260);
    await page.mouse.down();
    await page.mouse.move(530, 380);
    await page.mouse.up();
    await page.keyboard.press("v");
    await page.mouse.move(390, 310);
    await expect(stage).toHaveCSS("cursor", "move");
    await page.keyboard.press("Home");

    for (const [x, y, cursor] of [
      [390, 260, "nwse-resize"], [460, 260, "ns-resize"], [530, 260, "nesw-resize"],
      [530, 320, "ew-resize"], [530, 380, "nwse-resize"], [460, 380, "ns-resize"],
      [390, 380, "nesw-resize"], [390, 320, "ew-resize"],
    ] as const) {
      await page.mouse.move(x, y);
      await expect(stage).toHaveCSS("cursor", cursor);
    }

    await page.mouse.move(460, 230);
    await expect(stage).toHaveCSS("cursor", /svg.*16 16/);
    await page.mouse.down();
    await page.mouse.move(524, 256);
    await expect(stage).toHaveCSS("cursor", /svg.*16 16/);
    await page.mouse.up();

    await page.screenshot({ path: testInfo.outputPath("rotated-rectangle.png") });
    // The north handle rotates clockwise by roughly 45 degrees.
    await page.mouse.move(502, 278);
    await expect(stage).toHaveCSS("cursor", "nesw-resize");
    await page.mouse.down();
    await page.mouse.move(551, 252);
    await expect(stage).toHaveCSS("cursor", "nesw-resize");
    await page.mouse.up();

    await page.keyboard.press("a");
    await page.mouse.move(600, 410);
    await page.mouse.down();
    await page.mouse.move(760, 470);
    await page.mouse.up();
    await page.keyboard.press("v");
    await page.keyboard.press("End");
    for (const [x, y] of [[600, 410], [680, 440], [760, 470]]) {
      await page.mouse.move(x, y);
      await expect(stage).toHaveCSS("cursor", "crosshair");
    }
    await page.mouse.down();
    await page.mouse.move(780, 490);
    await expect(stage).toHaveCSS("cursor", "move");
    await page.mouse.up();

    await page.getByRole("button", { name: "Library, developer components" }).click();
    await page.getByRole("tab", { name: "shapes", exact: true }).click();
    await page.getByRole("button", { name: "Rounded rectangle", exact: true }).click();
    await page.mouse.move(610, 540);
    await expect(stage).toHaveCSS("cursor", "copy");

    const tool = page.getByRole("button", { name: "Pencil (P)", exact: true });
    await tool.click();
    await expect(tool).toHaveCSS("cursor", "pointer");
    await page.mouse.move(610, 540);
    await expect(stage).toHaveCSS("cursor", /svg.*5 27/);
  } finally {
    expect((await page.request.delete(`/api/rooms/${id}`, { headers })).ok()).toBeTruthy();
  }
});
