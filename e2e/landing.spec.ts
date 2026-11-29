import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const viewports = [[360, 800], [390, 844], [768, 1024], [1024, 768], [1280, 900], [1440, 900], [1920, 1080], [2560, 1440], [3840, 2160]];

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`landing in ${colorScheme}`, () => {
    test.use({ colorScheme, storageState: { cookies: [], origins: [] } });

    test("responsive layout, accessible joining, and screenshots", async ({ page }, testInfo) => {
      test.setTimeout(120_000);
      await page.addInitScript(() => {
        const shifts: number[] = [];
        Object.assign(window, { landingLayoutShifts: shifts });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const shift = entry as PerformanceEntry & { hadRecentInput: boolean; value: number };
            if (!shift.hadRecentInput) shifts.push(shift.value);
          }
        }).observe({ type: "layout-shift", buffered: true });
      });

      for (const [width, height] of viewports) {
        await page.setViewportSize({ width, height });
        await page.goto("/");
        const input = page.getByRole("textbox", { name: "Join with room ID or link" });
        const join = page.getByRole("button", { name: "Join board" });
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        await expect(join).toBeDisabled();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        if (width >= 1920) {
          const footer = (await page.getByRole("contentinfo").boundingBox())!;
          expect(footer.y + footer.height).toBeCloseTo(height, 0);
        }

        if (![390, 768, 1024, 1440, 1920].includes(width)) continue;

        await page.screenshot({ path: testInfo.outputPath(`${width}-empty.png`), fullPage: true });
        expect(await page.evaluate(() => {
          const { landingLayoutShifts } = window as Window & { landingLayoutShifts?: number[] };
          return landingLayoutShifts!.reduce((total, shift) => total + shift, 0);
        })).toBeLessThan(0.05);
        await page.getByRole("link", { name: "Try without an account" }).click();
        await expect(input).toBeFocused();
        await page.screenshot({ path: testInfo.outputPath(`${width}-focus.png`), fullPage: true });
        await input.fill("invalid");
        await input.press("Enter");
        await expect(page.getByRole("alert").filter({ hasText: "Enter a valid room ID or board link." })).toBeVisible();
        await page.screenshot({ path: testInfo.outputPath(`${width}-invalid.png`), fullPage: true });

        await input.fill("https://canvasly.example/r/abc123def456");
        await expect(input).toHaveAttribute("aria-invalid", "false");
        await expect(join).toBeEnabled();
        await page.screenshot({ path: testInfo.outputPath(`${width}-valid.png`), fullPage: true });
        await join.hover();
        await page.screenshot({ path: testInfo.outputPath(`${width}-hover.png`), fullPage: true });

        let finishRequest!: () => void;
        const holdRequest = new Promise<void>((resolve) => { finishRequest = resolve; });
        await page.route("**/api/rooms/resolve", async (route) => {
          expect(route.request().postDataJSON()).toEqual({ input: "abc123def456" });
          await holdRequest;
          await route.fulfill({ status: 404, json: { error: "Board not found" } });
        }, { times: 1 });
        await join.click();
        await expect(join).toBeDisabled();
        await expect(join).toContainText("Joining");
        await page.screenshot({ path: testInfo.outputPath(`${width}-loading.png`), fullPage: true });
        finishRequest();
        await expect(page.getByText("Board not found", { exact: true })).toBeVisible();
      }

      for (const width of [390, 1920]) {
        await page.setViewportSize({ width, height: 1080 });
        await page.goto("/");
        const { violations } = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(violations.filter(({ impact }) => impact === "serious" || impact === "critical")).toEqual([]);
      }

      for (const label of ["Privacy", "Terms"]) {
        await page.goto("/");
        await page.getByRole("link", { name: label, exact: true }).click();
        await expect(page.getByRole("heading", { name: label, level: 1 })).toBeVisible();
      }
    });
  });
}

test("signed-in home redirects to the dashboard", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "My boards" })).toBeVisible();
});
