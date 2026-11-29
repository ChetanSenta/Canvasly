import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const viewports = [[1920, 1080], [1366, 768], [768, 1024], [390, 844]] as const;

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`auth in ${colorScheme}`, () => {
    test.use({ colorScheme, storageState: { cookies: [], origins: [] } });

    for (const mode of ["sign-in", "sign-up"] as const) {
      test(`${mode} layout, validation, and screenshots`, async ({ page }, testInfo) => {
        test.setTimeout(120_000);
        const signup = mode === "sign-up";
        const buttonText = signup ? "Create account" : "Sign in";
        const authEndpoint = `**/api/auth/${mode}/email`;

        for (const [width, height] of viewports) {
          await page.setViewportSize({ width, height });
          await page.goto(`/${mode}`);
          await expect(page).toHaveTitle(`${buttonText} | Canvasly`);
          await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
          await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
          await expect(page.getByRole("link", { name: "Back to home" })).toBeVisible();
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
          if (signup && width === 1366) {
            await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(height);
          }

          const take = (state: string) => page.screenshot({ path: testInfo.outputPath(`${width}-${state}.png`), fullPage: true });
          const email = page.getByLabel("Email", { exact: true });
          const password = page.getByLabel("Password", { exact: true });
          const confirm = page.getByLabel("Confirm password", { exact: true });
          const submit = page.getByRole("button", { name: buttonText, exact: true });
          await expect(email).toHaveCount(1);
          await take("empty");
          await email.focus();
          await expect(email).toBeFocused();
          await expect(email).toHaveCSS("border-radius", "12px");
          await expect(email).toHaveCSS("outline-width", "2px");
          await expect(email).toHaveCSS("outline-offset", "2px");
          await expect(email).toHaveCSS("box-shadow", "none");
          await take("focused");
          await email.fill("invalid");
          await password.focus();
          await expect(email).toHaveAttribute("aria-invalid", "true");
          await expect(page.getByText("Enter a valid email", { exact: true })).toBeVisible();
          await submit.click();
          await expect(page.getByText("Check the highlighted fields and try again.")).toBeAttached();
          await take("validation-errors");

          if (signup) await page.getByLabel("Name", { exact: true }).fill("Canvasly Test");
          await email.fill("auth-test@example.invalid");
          await password.fill("Sample-password-23");
          if (signup) {
            await confirm.fill("different");
            await expect(page.getByText("Passwords do not match", { exact: true })).toBeVisible();
            await confirm.fill("Sample-password-23");
            await expect(page.getByText("Passwords match", { exact: true })).toBeVisible();
          }
          await take("filled");
          const show = page.getByRole("button", { name: "Show password", exact: true }).first();
          await show.click();
          await expect(password).toHaveAttribute("type", "text");
          const hide = page.getByRole("button", { name: "Hide password", exact: true });
          await expect(hide).toHaveAttribute("aria-pressed", "true");
          await take("show-password");
          await hide.click();

          let release!: () => void;
          const hold = new Promise<void>((resolve) => { release = resolve; });
          await page.route(authEndpoint, async (route) => {
            await hold;
            await route.fulfill({
              status: signup ? 422 : 401,
              json: {
                code: signup ? "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" : "INVALID_EMAIL_OR_PASSWORD",
                message: "Simulation",
              },
            });
          }, { times: 1 });

          try {
            await (signup ? confirm : password).press("Enter");
            const loading = page.getByRole("button", { name: signup ? "Creating account…" : "Signing in…" });
            await expect(loading).toBeDisabled();
            await take("loading");
          } finally {
            release();
          }
          if (signup) await expect(page.getByRole("link", { name: "Sign in instead" })).toBeVisible();
          else await expect(page.getByText("Incorrect email or password", { exact: true }).filter({ visible: true }).last()).toBeVisible();
          await take(signup ? "duplicate-email" : "wrong-credentials");
        }

        await page.goto(`/${mode}`);
        const { violations } = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
        expect(violations.filter(({ impact }) => impact === "serious" || impact === "critical")).toEqual([]);
      });
    }
  });
}

test("authenticated visitors to either auth page go to the dashboard", async ({ page }) => {
  for (const path of ["/sign-in", "/sign-up", "/login", "/signup"]) {
    await page.goto(`${path}?next=%2Fr%2Fabc123def456`);
    await expect(page).toHaveURL(/\/dashboard$/);
  }
});

test.describe("guest auth flows", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("sign-in returns a guest to a validated local destination", async ({ page }) => {
    await page.goto("/login?next=%2Fdashboard%3Fauth-return%3D1");
    await expect(page).toHaveURL(/\/sign-in\?next=/);
    await page.getByLabel("Email", { exact: true }).fill(process.env.PLAYWRIGHT_EMAIL ?? "demo@liveboard.dev");
    await page.getByLabel("Password", { exact: true }).fill(process.env.PLAYWRIGHT_PASSWORD ?? "password123");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard\?auth-return=1$/);
  });

  test("the signup API reports an existing account with a sign-in option", async ({ page }) => {
    await page.goto("/sign-up");
    await page.getByLabel("Name", { exact: true }).fill("Canvasly Test");
    await page.getByLabel("Email", { exact: true }).fill(process.env.PLAYWRIGHT_EMAIL ?? "demo@liveboard.dev");
    await page.getByLabel("Password", { exact: true }).fill("Unused-test-phrase23");
    await page.getByLabel("Confirm password", { exact: true }).fill("Unused-test-phrase23");
    await page.getByRole("button", { name: "Create account", exact: true }).click();
    await expect(page.getByRole("link", { name: "Sign in instead" })).toBeVisible();
  });
});
