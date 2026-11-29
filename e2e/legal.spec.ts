import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const sizes = [[1920, 1080], [1366, 768], [768, 1024], [390, 844]] as const;
const samples = [
  ["", "Empty", 0],
  ["Password123!", "Weak", 1],
  ["Atlas2026", "Fair", 2],
  ["OrbitPaper53", "Good", 3],
  ["Cedar-Brisk-Moon-58", "Strong", 4],
] as const;

async function assertNoBlockingAxeViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.filter(({ impact }) => impact === "serious" || impact === "critical")).toEqual([]);
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`legal and password in ${colorScheme}`, () => {
    test.use({ colorScheme, storageState: { cookies: [], origins: [] } });

    test("legal pages at desktop, tablet, and mobile sizes", async ({ page }, testInfo) => {
      test.setTimeout(60_000);
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        for (const name of ["Privacy", "Terms"]) {
          const slug = name.toLowerCase();
          await page.goto(`/${slug}`);
          await expect(page).toHaveTitle(`${name} | Canvasly`);
          await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
          await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
          await expect(page.getByRole("link", { name: "GitHub issues", exact: true })).toBeVisible();
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
          const toc = page.getByRole("navigation", { name: "On this page" });
          if (width >= 1280) {
            const anchor = name === "Privacy" ? "What we collect and why" : "Acceptable use";
            await expect(toc.getByRole("link", { name: anchor })).toBeVisible();
            await toc.getByRole("link", { name: anchor }).click();
            await expect(page).toHaveURL(name === "Privacy" ? /#what-we-collect$/ : /#acceptable-use$/);
            const heading = page.getByRole("heading", { name: anchor });
            await expect(heading).toBeInViewport();
            await page.evaluate(() => window.scrollTo(0, 0));
          } else await expect(toc).toBeHidden();
          if (width === 390) await assertNoBlockingAxeViolations(page);
          await page.screenshot({ path: testInfo.outputPath(`${slug}-${width}.png`), fullPage: true });
        }
      }
      await page.emulateMedia({ media: "print" });
      await expect(page.getByRole("banner")).toBeHidden();
      await expect(page.getByRole("contentinfo")).toBeHidden();
      await expect(page.getByRole("heading", { name: "Terms", level: 1 })).toBeVisible();
    });

    test("password feedback and terms notice at each size", async ({ page }, testInfo) => {
      test.setTimeout(60_000);
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        await page.goto("/sign-up");
        const field = page.getByLabel("Password", { exact: true });
        const strength = page.getByRole("meter", { name: "Estimated password strength" });
        const notice = page.locator("p").filter({ hasText: "By creating an account" });
        const take = (state: string) => page.screenshot({ path: testInfo.outputPath(`signup-${width}-${state}.png`), fullPage: true });
        for (const [password, label, value] of samples) {
          await field.fill(password);
          await expect(strength).toHaveAttribute("aria-valuenow", String(value));
          await expect(strength).toHaveAttribute("aria-valuetext", label);
          if (value > 0) {
            const contrast = await strength.evaluate((meter) => {
              const luminance = (color: string) => {
                const canvas = document.createElement("canvas");
                canvas.width = canvas.height = 1;
                const context = canvas.getContext("2d")!;
                context.fillStyle = color;
                context.fillRect(0, 0, 1, 1);
                const [r, g, b] = Array.from(context.getImageData(0, 0, 1, 1).data)
                  .map((channel) => channel / 255)
                  .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
                return 0.2126 * r + 0.7152 * g + 0.0722 * b;
              };
              const segment = luminance(getComputedStyle(meter.firstElementChild!).backgroundColor);
              const surface = luminance(getComputedStyle(meter.closest("section")!).backgroundColor);
              return (Math.max(segment, surface) + 0.05) / (Math.min(segment, surface) + 0.05);
            });
            expect(contrast).toBeGreaterThanOrEqual(3);
          }
          await take(label.toLowerCase());
        }
        await field.focus();
        await expect(field).toHaveCSS("outline-width", "2px");
        await expect(field).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
        await expect(field).toHaveCSS("box-shadow", "none");
        await take("focused");
        await field.press("Tab");
        const toggle = page.getByRole("button", { name: "Show password" }).first();
        await expect(toggle).toBeFocused();
        await expect(toggle).toHaveCSS("box-shadow", "none");
        await expect(notice.getByRole("link", { name: "Privacy Policy" })).toHaveCSS("white-space", "nowrap");
        await expect(notice.getByRole("link", { name: "Terms", exact: true })).toHaveAttribute("target", "_blank");
        if (width === 390) await assertNoBlockingAxeViolations(page);
        await take("terms-notice");
      }
    });
  });
}

test("signed-in legal navigation includes the dashboard", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("navigation", { name: "Account" }).getByRole("link", { name: "My boards" })).toHaveAttribute("href", "/dashboard");
});

test("signup endpoint enforces the displayed password rules", async ({ request, baseURL }) => {
  const result = await request.post("/api/auth/sign-up/email", {
    headers: { origin: new URL(baseURL!).origin },
    data: {
      name: "Password rule check",
      email: process.env.PLAYWRIGHT_EMAIL ?? "demo@liveboard.dev",
      password: "lowercaseonly",
    },
  });
  expect(result.status()).toBe(400);
  expect(await result.json()).toMatchObject({ code: "PASSWORD_REQUIREMENTS" });
});
