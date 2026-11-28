import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function openBoard(page: Page) {
  const board = page.locator('main a[href^="/r/"]').first();
  await expect(board, "The test account needs an editable board").toBeVisible();
  await board.click();
  await expect(page.getByLabel("Whiteboard canvas", { exact: true })).toBeVisible();
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const blocking = violations.filter(({ impact }) => impact === "critical" || impact === "serious");
  expect(blocking.map(({ id, impact, nodes }) => ({
    id, impact, elements: nodes.map(({ target, failureSummary, html }) => ({ target, failureSummary, html })),
  }))).toEqual([]);
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: "reduce" });
    test.beforeEach(async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("heading", { name: "My boards" })).toBeVisible();
      await expect(page.locator("html")).toHaveCSS("color-scheme", colorScheme);
    });

    test("dashboard", async ({ page }) => {
      await expectAccessible(page);
      const account = page.getByRole("button", { name: /account menu for/i });
      for (const width of [1280, 360]) {
        await page.setViewportSize({ width, height: 720 });
        const alignment = await account.evaluate((element) => {
          const button = element.getBoundingClientRect();
          const avatar = element.firstElementChild!.getBoundingClientRect();
          return {
            square: button.width - button.height,
            x: avatar.x + avatar.width / 2 - button.x - button.width / 2,
            y: avatar.y + avatar.height / 2 - button.y - button.height / 2,
          };
        });
        expect(alignment).toEqual({ square: 0, x: 0, y: 0 });
      }
    });

    test("whiteboard", async ({ page }) => {
      await openBoard(page);
      await expectAccessible(page);
      await page.getByRole("button", { name: "Rectangle (R)", exact: true }).click();
      const settings = page.getByRole("button", { name: /^Tool settings \(/ });
      if (await settings.getAttribute("aria-expanded") !== "true") await settings.click();
      await expect(page.getByRole("slider", { name: "Opacity" })).toBeVisible();
      await expectAccessible(page);
    });

    test("share dialog", async ({ page }) => {
      await openBoard(page);
      const trigger = page.getByRole("button", { name: "Share board and manage access" });
      await trigger.click();
      const dialog = page.getByRole("dialog", { name: /^Share/ });
      await expect(dialog.getByLabel("Invite by email")).toBeVisible();
      await expectAccessible(page);
      const role = dialog.getByLabel("Invite role", { exact: true });
      await role.click();
      await expect(page.getByRole("option", { name: "Viewer" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("option", { name: "Viewer" })).toBeHidden();
      await expect(role).toBeFocused();
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
    });
  });
}

test("keyboard navigation and narrow viewport", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 420 });
  await page.goto("/");
  const options = page.getByRole("button", { name: /^Options for / }).first();
  await options.focus();
  await options.press("ArrowDown");
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem", { name: "Open board" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(options).toBeFocused();
  await options.press("ArrowDown");
  await menu.getByRole("menuitem", { name: "Rename" }).click();
  const rename = page.getByRole("textbox", { name: "Board name" });
  await expect(rename).toBeFocused();
  await rename.press("Escape");
  await expect(options).toBeFocused();
  await openBoard(page);
  await page.getByRole("link", { name: "Skip to canvas" }).focus();
  await page.keyboard.press("Enter");
  const canvas = page.getByLabel("Whiteboard canvas", { exact: true });
  await expect(canvas).toBeFocused();
  await expect(canvas.getByRole("option").first()).toBeVisible();
  await canvas.press("ArrowDown");
  await expect(canvas.getByRole("option", { selected: true })).toBeVisible();
  await canvas.press("Alt+ArrowDown");
  await canvas.press("Enter");
  const editor = page.getByRole("textbox", { name: "Text editor" });
  await expect(editor).toBeFocused();
  await editor.press("Escape");
  await expect(canvas).toBeFocused();

  await canvas.press("Shift+F10");
  const actions = page.getByRole("menu", { name: "Canvas actions" });
  await expect(actions).toBeVisible();
  await expect(actions.getByRole("menuitem", { name: "Group selection" })).toBeDisabled();
  await expect(actions.getByRole("menuitem", { name: "Paste" })).toBeDisabled();
  await page.keyboard.press("Home");
  await expect(actions.getByRole("menuitem", { name: "Bring to front" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(actions.getByRole("menuitem", { name: "Bring forward" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(canvas).toBeFocused();
  await canvas.press("Shift+F10");
  await actions.getByRole("menuitem", { name: "Copy" }).click();
  await expect(canvas).toBeFocused();
  await canvas.press("Shift+F10");
  await expect(actions.getByRole("menuitem", { name: "Paste" })).toBeEnabled();
  await page.keyboard.press("Escape");

  const library = page.getByRole("button", { name: "Library, developer components" });
  await library.focus();
  await library.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Library" });
  const tabs = dialog.getByRole("tablist");
  await tabs.getByRole("tab", { name: "Components" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(tabs.getByRole("tab", { name: "Diagrams" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("tabpanel", { name: "Diagrams" })).toBeVisible();
  await expectAccessible(page);
  await page.keyboard.press("Escape");
  await expect(library).toBeFocused();
  await page.setViewportSize({ width: 768, height: 900 });
  const tools = page.getByRole("navigation", { name: "Board tools" });
  const strip = tools.locator("[data-toolbar-scroll]");
  expect(await strip.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
  await page.setViewportSize({ width: 320, height: 420 });
  await expect(tools.getByRole("button", { name: "More options" })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("export dialog and import confirmation", async ({ page }) => {
  await page.goto("/");
  await openBoard(page);
  await page.getByRole("button", { name: "More options" }).click();
  await page.getByRole("menuitem", { name: "Export & import…" }).click();
  const dialog = page.getByRole("dialog", { name: "Export & import" });
  await expect(dialog).toBeVisible();
  await expectAccessible(page);
  await dialog.locator('input[type="file"]').setInputFiles({
    name: "board.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(dialog.getByRole("button", { name: "Replace canvas" })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel import" }).click();
  await expect(dialog.getByRole("button", { name: "Import JSON…" })).toBeFocused();
});

test("clear canvas opens a confirmation", async ({ page }) => {
  await page.goto("/");
  await openBoard(page);
  await page.getByRole("button", { name: "More options" }).click();
  await page.getByRole("menuitem", { name: "Clear canvas…" }).click();
  const dialog = page.getByRole("dialog", { name: "Clear canvas?" });
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "More options" })).toBeFocused();
});

test.describe("signed-out routes", () => {
  test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 320, height: 720 } });

  for (const [route, heading] of [
    ["/", /infinite canvas/i],
    ["/login", "Welcome back"],
    ["/signup", "Create your account"],
    ["/r/invalid", "Room not found"],
  ] as const) {
    test(route, async ({ page }) => {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expectAccessible(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    });
  }
});

test("tool settings leaves room for a visible scrollbar", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 650 });
  await page.goto("/");
  await openBoard(page);
  await page.getByRole("button", { name: "Rectangle (R)", exact: true }).click();
  const toggle = page.getByRole("button", { name: /^Tool settings \(/ });
  if (await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
  const panel = page.getByRole("complementary", { name: "Tool settings" });
  await expect(panel).toBeVisible();
  await page.addStyleTag({ content: 'aside[aria-label="Tool settings"] ::-webkit-scrollbar { width: 18px; }' });
  for (const width of [1024, 320]) {
    await page.setViewportSize({ width, height: 650 });
    const scrollArea = panel.locator("div").filter({ has: page.getByRole("radiogroup", { name: "Stroke color" }) }).last();
    const dimensions = await scrollArea.evaluate((element) => ({
      horizontalOverflow: element.scrollWidth - element.clientWidth,
      verticalOverflow: element.scrollHeight - element.clientHeight,
    }));
    expect(dimensions.verticalOverflow).toBeGreaterThan(0);
    expect(dimensions.horizontalOverflow).toBe(0);

    const opacity = panel.getByRole("slider", { name: "Opacity" });
    await opacity.scrollIntoViewIfNeeded();
    await expect(opacity).toBeInViewport();
    await scrollArea.evaluate((node) => { node.scrollTop = node.scrollHeight; });
    const layer = await panel.getByRole("button", { name: /^Bring to front/ }).boundingBox();
    const scrollBounds = await scrollArea.boundingBox();
    expect(layer!.y + layer!.height).toBeLessThanOrEqual(scrollBounds!.y + scrollBounds!.height - 15);
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`Library layout in ${colorScheme}`, () => {
    test.use({ colorScheme, reducedMotion: "reduce" });

    for (const [width, height] of [[1920, 1080], [1280, 720], [1024, 600], [768, 900], [360, 800]]) {
      test(`${width}x${height}`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width, height });
        await page.goto("/");
        await openBoard(page);
        const trigger = page.getByRole("button", { name: "Library, developer components" });
        await trigger.click();
        const dialog = page.getByRole("dialog", { name: "Library" });
        const header = dialog.getByRole("heading", { name: "Library" });
        const toolbar = page.locator('nav[aria-label="Board tools"]');
        for (const [tab, query] of [["Shapes", "rectangle"], ["Diagrams", "flowchart"], ["Components", "api server"]]) {
          await dialog.getByRole("tab", { name: tab }).click();
          const search = dialog.getByRole("textbox", { name: `Search ${tab.toLowerCase()}` });
          const list = dialog.getByRole("tabpanel", { name: tab });
          const last = list.getByRole("button").last();
          await expect(last).toBeAttached();
          await expect.poll(() => list.evaluate((node) => node.scrollTop)).toBe(0);
          await page.screenshot({ path: testInfo.outputPath(`${tab.toLowerCase()}-empty-search.png`) });

          const headerTop = (await header.boundingBox())!.y;
          await list.evaluate((node) => { node.scrollTop = node.scrollHeight; });
          const lastBox = (await last.boundingBox())!;
          const listBox = (await list.boundingBox())!;
          expect(lastBox.y).toBeGreaterThanOrEqual(listBox.y - 1);
          expect(listBox.y + listBox.height - lastBox.y - lastBox.height).toBeGreaterThanOrEqual(15);
          expect((await header.boundingBox())!.y).toBe(headerTop);
          await page.screenshot({ path: testInfo.outputPath(`${tab.toLowerCase()}-end-of-list.png`) });
          const panelBox = (await dialog.boundingBox())!;
          if (width < 1024) {
            const toolbarBox = (await toolbar.boundingBox())!;
            expect(panelBox.y + panelBox.height).toBeLessThan(toolbarBox.y);
            expect(panelBox.height).toBeLessThanOrEqual(height * 0.7);
          } else {
            expect(width - panelBox.x - panelBox.width).toBeCloseTo(16, 0);
            expect(panelBox.y + panelBox.height).toBeLessThanOrEqual(height - 16);
          }

          await search.fill(query);
          await expect(list.getByRole("button").first()).toBeVisible();
          await expect.poll(async () => (await dialog.boundingBox())!.height).toBeLessThan(panelBox.height);
          await page.screenshot({ path: testInfo.outputPath(`${tab.toLowerCase()}-filled-search.png`) });
          await search.fill("xyz-no-matches");
          await expect(list.getByRole("status")).toContainText(`No ${tab.toLowerCase()} match`);
          await dialog.getByRole("button", { name: "Clear search" }).click();
          await expect(search).toBeFocused();
          await expect(search).toHaveValue("");
        }
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
      });
    }
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`Board overflow in ${colorScheme}`, () => {
    test.use({ colorScheme, reducedMotion: "reduce" });

    for (const [width, height] of [[1920, 1080], [1280, 720], [768, 900], [360, 800]]) {
      test(`${width}x${height}`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width, height });
        await page.goto("/");
        await openBoard(page);
        const toolbar = page.locator('nav[aria-label="Board tools"]');
        const trigger = toolbar.locator("#board-more-trigger");
        const menu = page.getByRole("menu", { name: "Board options" });
        const hint = page.locator(".board-tool-hint");
        const front = menu.getByRole("menuitem", { name: "Bring to front" });

        if (width >= 1280) await expect(hint).toBeVisible();
        await trigger.press("Enter");
        await expect(front).toBeDisabled();
        await expect(front).toContainText("⌥]");
        await expect(menu).toHaveCSS("border-top-left-radius", "12px");
        await expect(menu).toHaveCSS("padding-top", "6px");
        await expect(front).toHaveCSS("height", "36px");
        await expect(front).toHaveCSS("border-top-left-radius", "8px");
        await expect(front).toHaveCSS("padding-left", "12px");
        await expect(hint).toBeHidden();
        await page.screenshot({ path: testInfo.outputPath("disabled.png") });

        const canvas = page.getByLabel("Whiteboard canvas", { exact: true });
        const menuBox = (await menu.boundingBox())!;
        const toolbarBox = (await toolbar.boundingBox())!;
        const triggerBox = (await trigger.boundingBox())!;
        const above = menuBox.y < toolbarBox.y;
        const triggerGap = above ? triggerBox.y - menuBox.y - menuBox.height : menuBox.y - triggerBox.y - triggerBox.height;
        expect(triggerGap).toBeCloseTo(8, 0);
        expect(above ? menuBox.y + menuBox.height : toolbarBox.y + toolbarBox.height)
          .toBeLessThan(above ? toolbarBox.y : menuBox.y);
        expect(menuBox.x).toBeGreaterThanOrEqual(7);
        expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(width - 7);
        expect(menuBox.y).toBeGreaterThanOrEqual(7);
        expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(height - 7);

        const contrast = () => front.evaluate((item) => {
          const luminance = (color: string) => {
            const [r, g, b] = (color.match(/[\d.]+/g) ?? []).slice(0, 3).map((value) => {
              const channel = Number(value) / 255;
              return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          };
          const style = getComputedStyle(item);
          const bg = style.backgroundColor === "rgba(0, 0, 0, 0)"
            ? getComputedStyle(item.closest('[role="menu"]')!).backgroundColor
            : style.backgroundColor;
          const values = [luminance(style.color), luminance(bg)].sort((a, b) => b - a);
          return (values[0] + 0.05) / (values[1] + 0.05);
        });
        expect(await contrast()).toBeGreaterThanOrEqual(4.5);

        await page.keyboard.press("Escape");
        await expect(trigger).toBeFocused();
        if (width >= 1280) await expect(hint).toBeVisible();
        await expect(canvas.getByRole("option").first()).toBeVisible();
        await canvas.press("ArrowDown");
        await trigger.press("Space");
        await expect(front).toBeEnabled();
        expect(await contrast()).toBeGreaterThanOrEqual(4.5);
        await page.keyboard.press("Home");
        if (width >= 1280) await expect(front).toBeFocused();
        await page.screenshot({ path: testInfo.outputPath("enabled.png") });
        await page.mouse.click(2, height / 2);
        await expect(menu).toBeHidden();
        await trigger.click();
        await expect(menu).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(trigger).toBeFocused();
      });
    }
  });
}

test("the Text tool writes a label inside a diamond", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  const headers = { origin: new URL(page.url()).origin };
  const response = await page.request.post("/api/rooms", {
    headers,
    data: { name: "Shape label test", visibility: "private" },
  });
  expect(response.ok()).toBeTruthy();
  const { room: { id } } = await response.json();

  try {
    await page.goto(`/r/${id}`);
    const canvas = page.getByLabel("Whiteboard canvas", { exact: true });
    await page.getByRole("button", { name: "Diamond (D)", exact: true }).click();
    await page.getByRole("radiogroup", { name: "Fill color" }).getByTitle("Pale pink", { exact: true }).click();
    await canvas.press("Enter");
    await expect(canvas.getByRole("option", { name: "Diamond 1" })).toBeVisible();

    const fillPixel = () => page.locator(".konvajs-content canvas").first().evaluate((node) => {
      const canvas = node as HTMLCanvasElement;
      const scale = canvas.width / canvas.getBoundingClientRect().width;
      return [...canvas.getContext("2d")!.getImageData(640 * scale, 340 * scale, 1, 1).data];
    });
    await expect.poll(fillPixel).toEqual([252, 231, 243, 255]);
    await page.getByRole("button", { name: "Text (T)", exact: true }).click();
    await page.mouse.click(640, 360);
    const editor = page.getByRole("textbox", { name: "Text editor" });
    await expect(editor).toBeFocused();
    await expect(editor).toHaveCSS("outline-style", "none");
    await expect.poll(fillPixel).toEqual([252, 231, 243, 255]);
    const input = (await editor.boundingBox())!;
    expect(input.x + input.width / 2).toBeCloseTo(640, 0);
    expect(input.y + input.height / 2).toBeCloseTo(360, 0);
    await editor.fill("Inside the diamond");
    await editor.press("Escape");
    await expect(canvas.getByRole("option", { name: "Diamond 1, Inside the diamond" })).toBeVisible();
    await expect(canvas.getByRole("option")).toHaveCount(1);

    const paletteTrigger = page.getByRole("button", { name: /^Label color:/ });
    await paletteTrigger.click();
    await expect(paletteTrigger).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("radiogroup", { name: "Label color presets" })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "Apply", exact: true })).toBeInViewport({ ratio: 1 });
    await paletteTrigger.click();

    await canvas.press("v");
    await canvas.press("Shift+ArrowRight");
    await page.mouse.dblclick(650, 360);
    await expect(editor).toHaveValue("Inside the diamond");
    const moved = (await editor.boundingBox())!;
    expect(moved.x + moved.width / 2).toBeCloseTo(650, 0);
    await editor.press("Escape");
    const font = page.getByRole("combobox", { name: "Font family" });
    await expect(font).toHaveText("System sans");
    await font.click();
    await page.getByRole("option", { name: "Georgia", exact: true }).click();
    await expect(font).toHaveText("Georgia");
    await canvas.press("Enter");
    await expect(editor).toHaveValue("Inside the diamond");
    await expect(editor).toHaveCSS("font-family", "Georgia");
    await editor.press("Escape");
  } finally {
    await page.goto("/");
    const cleanup = await page.request.delete(`/api/rooms/${id}`, { headers });
    expect(cleanup.ok()).toBeTruthy();
  }
});

test("the room code button copies the code without a URL", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await openBoard(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: async (text: string) => { document.body.dataset.clipboardTestValue = text; },
    });
  });
  const code = new URL(page.url()).pathname.split("/").at(-1)!;
  await page.getByRole("button", { name: `Copy room code ${code}` }).click();
  await expect(page.locator("body")).toHaveAttribute("data-clipboard-test-value", code);
  await expect(page.getByRole("status").filter({ hasText: "Room code copied" })).toBeVisible();
});

test("the text selection bounds follow font size and family", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  const headers = { origin: new URL(page.url()).origin };
  const response = await page.request.post("/api/rooms", {
    headers,
    data: { name: "Text bounds test", visibility: "private" },
  });
  expect(response.ok()).toBeTruthy();
  const { room: { id } } = await response.json();

  try {
    await page.goto(`/r/${id}`);
    const canvas = page.getByLabel("Whiteboard canvas", { exact: true });
    await canvas.press("t");
    await canvas.press("Enter");
    const editor = page.getByRole("textbox", { name: "Text editor" });
    await expect(editor).toBeFocused();
    await expect(editor).toHaveAttribute("placeholder", "Type text…");
    await expect(editor).toHaveCSS("border-radius", "6px");
    const initialWidth = (await editor.boundingBox())!.width;
    const text = "hwek\nA much longer second line";
    await editor.fill(text);
    await expect.poll(async () => (await editor.boundingBox())!.width).toBeGreaterThan(initialWidth);
    await editor.press("Escape");
    await expect(canvas.getByRole("option", { selected: true })).toBeVisible();

    const save = page.waitForRequest((request) =>
      request.method() === "PUT" && request.url().endsWith(`/api/rooms/${id}/snapshot`) &&
      request.postDataJSON().state.some((element: { fontSize?: number; fontFamily?: string }) =>
        element.fontSize === 40 && element.fontFamily === "Courier New"),
    );
    await page.getByRole("button", { name: "Font size 40", exact: true }).click();
    const family = page.getByRole("combobox", { name: "Font family" });
    await family.click();
    await page.getByRole("option", { name: "Courier New", exact: true }).click();
    await expect(family).toHaveText("Courier New");
    const { state: [element] } = (await save).postDataJSON();
    const width = await page.evaluate(({ text, fontFamily }) => {
      const context = document.createElement("canvas").getContext("2d")!;
      context.font = `40px ${fontFamily}`;
      return Math.ceil(Math.max(...text.split("\n").map((line: string) => context.measureText(line).width)));
    }, { text, fontFamily: element.fontFamily ?? "Inter" });
    expect(element.width).toBe(width);
    expect(element.height).toBe(100);
  } finally {
    await page.goto("/");
    const cleanup = await page.request.delete(`/api/rooms/${id}`, { headers });
    expect(cleanup.ok()).toBeTruthy();
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`Canvas label rendering in ${colorScheme}`, () => {
    test.use({ colorScheme, reducedMotion: "reduce" });

    for (const zoom of [50, 100, 200]) {
      test(`${zoom}% zoom`, async ({ page }, testInfo) => {
        test.setTimeout(90_000);
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.addInitScript(() => localStorage.setItem("live-board:tool-settings-open", "false"));
        await page.goto("/");
        const headers = { origin: new URL(page.url()).origin };
        const response = await page.request.post("/api/rooms", {
          headers, data: { name: "Label rendering test", visibility: "private" },
        });
        expect(response.ok()).toBeTruthy();
        const { room: { id } } = await response.json();
        const common = {
          x: 320, y: 150, width: 240, height: 160, points: null, stroke: "#9333ea",
          fill: "#e9d5ff", strokeWidth: 3, strokeStyle: "solid", edges: "rounded",
          opacity: 1, sloppiness: 0, rotation: 0,
        };
        const fixtures = [
          { ...common, id: "rectangle", type: "rectangle" },
          { ...common, id: "diamond", type: "diamond" },
          { ...common, id: "ellipse", type: "ellipse", fill: "#241238" },
          { ...common, id: "rotated-diamond", type: "diamond", rotation: 30 },
          { ...common, id: "arrow", type: "arrow", points: [320, 190, 560, 250], fill: "transparent" },
        ];
        let fixture = fixtures[0];
        await page.route(`**/api/rooms/${id}/snapshot`, (route) =>
          route.fulfill({ json: { exists: true, state: [fixture], version: 1, updatedAt: null } }),
        );

        try {
          for (fixture of fixtures) {
            await page.goto(`/r/${id}`);
            const canvas = page.getByLabel("Whiteboard canvas", { exact: true });
            await expect(canvas.locator(`#canvas-element-${fixture.id}`)).toBeVisible();
            const reset = page.getByRole("button", { name: /^Reset zoom/ });
            await reset.click();
            const zoomButton = page.getByRole("button", { name: zoom > 100 ? "Zoom in" : "Zoom out", exact: true });
            for (let step = 0; step < Math.abs(zoom - 100) / 10; step++) await zoomButton.click();
            await expect(reset).toContainText(`${zoom}%`);
            await canvas.press("ArrowDown");
            await canvas.press("Enter");
            const editor = page.getByRole("textbox", { name: "Text editor" });
            await expect(editor).toBeFocused();
            await expect(editor).toHaveAttribute("placeholder", "Type to label");
            const placeholderMetrics = await editor.evaluate((input) => {
              const { height, lineHeight } = getComputedStyle(input);
              return { height: parseFloat(height), lineHeight: parseFloat(lineHeight) };
            });
            expect(placeholderMetrics.height + 0.02).toBeGreaterThanOrEqual(placeholderMetrics.lineHeight);
            await expect(editor).toHaveCSS("outline-style", "none");
            await expect(editor).toHaveCSS("caret-color",
              fixture.fill === "#241238" || (fixture.type === "arrow" && colorScheme === "dark") ? "rgb(255, 255, 255)" : "rgb(31, 41, 55)");
            if (fixture.rotation) await expect(editor).not.toHaveCSS("transform", "none");
            await page.screenshot({ path: testInfo.outputPath(`${fixture.id}-empty.png`) });

            await editor.fill("Quarterly plan");
            await page.screenshot({ path: testInfo.outputPath(`${fixture.id}-typing.png`) });
            await editor.press("Shift+Enter");
            await expect(editor).toHaveValue("Quarterly plan\n");
            const startingFontSize = await editor.evaluate((element) => getComputedStyle(element).fontSize);
            const longText = fixture.id === "diamond"
              ? `Quarterly plan\nReview milestones ${"unbrokentext".repeat(18)}`
              : "Quarterly plan and the next steps\nReview milestones with the whole team";
            await editor.fill(longText);
            if (fixture.id === "diamond") {
              await expect.poll(() => editor.evaluate((element) => {
                const style = getComputedStyle(element);
                return parseFloat(style.height) / parseFloat(style.lineHeight);
              })).toBeGreaterThan(1);
              await expect(editor).toHaveCSS("font-size", startingFontSize);
            }
            await page.screenshot({ path: testInfo.outputPath(`${fixture.id}-long.png`) });
            const pixels = () => page.locator(".konvajs-content canvas").first().evaluate((node) =>
              (node as HTMLCanvasElement).toDataURL(),
            );
            const beforeCommit = await pixels();
            const saveResize = fixture.id === "diamond" && zoom === 50
              ? page.waitForRequest((request) =>
                request.method() === "PUT" && request.url().endsWith(`/api/rooms/${id}/snapshot`) &&
                request.postDataJSON().state.some((element: { text?: string }) => element.text === longText),
              )
              : null;
            await editor.press("Control+Enter");
            if (saveResize) {
              const { state: [element] } = (await saveResize).postDataJSON();
              expect(element.width).toBeGreaterThan(fixture.width);
              expect(element.height).toBeGreaterThan(fixture.height);
              expect(element.width / fixture.width).toBeCloseTo(element.height / fixture.height, 6);
            }
            await expect(editor).toBeHidden();
            await expect(canvas.getByRole("option")).toContainText("Review milestones");
            await expect.poll(pixels).toBe(beforeCommit);
            await page.screenshot({ path: testInfo.outputPath(`${fixture.id}-committed.png`) });

            if (zoom === 100 && (fixture.rotation || fixture.type === "arrow")) {
              const more = page.getByRole("button", { name: "More options" });
              await more.click();
              await page.getByRole("menuitem", { name: "Export & import…" }).click();
              const exportDialog = page.getByRole("dialog", { name: "Export & import" });
              const svgDownload = page.waitForEvent("download");
              await exportDialog.getByRole("button", { name: "Download SVG" }).click();
              const stream = (await (await svgDownload).createReadStream())!;
              let svg = "";
              for await (const chunk of stream) svg += chunk.toString();
              expect(svg).toContain("milestones");
              expect(svg).toContain('text-anchor="middle"');
              if (fixture.rotation) expect(svg).toContain('transform="rotate(30 ');
              if (fixture.type === "arrow") expect(svg).toContain('rx="5"');

              const pngDownload = page.waitForEvent("download");
              await exportDialog.getByRole("button", { name: "Download PNG" }).click();
              expect((await pngDownload).suggestedFilename()).toMatch(/\.png$/);
              await page.keyboard.press("Escape");
              await expect(exportDialog).toBeHidden();
            }

            await canvas.press("Control+z");
            await expect(canvas.getByRole("option")).not.toContainText("Quarterly plan");
            await canvas.press("Control+Shift+z");
            await expect(canvas.getByRole("option")).toContainText("Quarterly plan");
            await canvas.press("Enter");
            await expect(editor).toBeFocused();
            expect(await editor.evaluate((input: HTMLTextAreaElement) => [input.selectionStart, input.selectionEnd]))
              .toEqual([0, longText.length]);
            await editor.press("Backspace");
            await editor.press("Escape");
            await expect(canvas.getByRole("option")).not.toContainText("Quarterly plan");
          }
        } finally {
          const cleanup = await page.request.delete(`/api/rooms/${id}`, { headers });
          expect(cleanup.ok()).toBeTruthy();
        }
      });
    }
  });
}

test.describe("Shape label spacing", () => {
  test.use({ deviceScaleFactor: 2 });
  test.describe.configure({ mode: "parallel" });
  const samples = [
    "Plan",
    "Review the quarterly plan",
    "Review the quarterly plan with the team and confirm who owns each milestone before the next meeting.",
    "QuarterlyPlanning".repeat(20),
    Array.from({ length: 32 }, (_, index) => `Milestone ${index + 1}`).join("\n"),
  ];

  for (const colorScheme of ["light", "dark"] as const) {
    for (const zoom of [50, 100, 200]) {
      test(`${colorScheme} at ${zoom}%`, async ({ page }, testInfo) => {
        test.setTimeout(360_000);
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        await page.setViewportSize({ width: 1800, height: 1600 });
        await page.addInitScript(() => localStorage.setItem("live-board:tool-settings-open", "false"));
        await page.goto("/");
        const headers = { origin: new URL(page.url()).origin };
        const response = await page.request.post("/api/rooms", {
          headers, data: { name: "Shape spacing test", visibility: "private" },
        });
        expect(response.ok()).toBeTruthy();
        const { room: { id } } = await response.json();
        const scale = zoom / 100;
        const center = { x: 900 / scale, y: 800 / scale };
        const shapes = [
          { id: "rectangle", type: "rectangle", edges: "straight" },
          { id: "rounded", type: "rectangle", edges: "rounded" },
          { id: "ellipse", type: "ellipse" },
          { id: "diamond", type: "diamond" },
          { id: "library-rounded", type: "shape", shapeId: "roundedRect" },
          { id: "library-hexagon", type: "shape", shapeId: "hexagon" },
        ];
        let fixture: Record<string, unknown>;
        await page.route(`**/api/rooms/${id}/snapshot`, (route) =>
          route.fulfill({ json: { exists: true, state: [fixture], version: 1, updatedAt: null } }),
        );
        try {
          for (const shape of shapes) {
            for (const [size, width, height] of [["small", 96, 84], ["medium", 240, 168], ["large", 480, 336]] as const) {
              fixture = {
                x: center.x - width / 2, y: center.y - height / 2, width, height,
                fill: "#e9d5ff", stroke: "#9333ea", strokeWidth: 2, strokeStyle: "solid",
                opacity: 1, rotation: 0, sloppiness: 0, fontSize: 16, ...shape,
              };
              await page.goto(`/r/${id}`);
              const canvas = page.getByLabel("Whiteboard canvas", { exact: true });
              const option = canvas.locator(`#canvas-element-${shape.id}`);
              await expect(option).toBeVisible();
              const reset = page.getByRole("button", { name: /^Reset zoom/ });
              await reset.click();
              const zoomButton = page.getByRole("button", { name: zoom > 100 ? "Zoom in" : "Zoom out", exact: true });
              for (let step = 0; step < Math.abs(zoom - 100) / 10; step++) await zoomButton.click();
              const scene = page.locator(".konvajs-content canvas").first();
              const editor = page.getByRole("textbox", { name: "Text editor" });

              for (const [index, sample] of samples.entries()) {
                await canvas.press("ArrowDown");
                await canvas.press("Enter");
                await editor.fill(sample);
                await expect(editor).toHaveValue(sample);
                await expect(editor).toBeFocused();
                await expect(editor).toHaveCSS("font-size", `${16 * scale}px`);
                await page.evaluate(() => new Promise<void>((resolve) =>
                  requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
                ));
                const box = (await editor.boundingBox())!;
                const marginX = Math.max(230, box.width, width * scale * 0.55);
                const marginY = Math.max(150, box.height, height * scale * 0.55);
                const left = Math.max(0, Math.floor(box.x + box.width / 2 - marginX));
                const top = Math.max(0, Math.floor(box.y + box.height / 2 - marginY));
                const clip = {
                  x: left, y: top,
                  width: Math.min(1800 - left, Math.ceil(2 * marginX)),
                  height: Math.min(1600 - top, Math.ceil(2 * marginY)),
                };
                const prefix = `${shape.id}-${size}-${index}`;
                await page.screenshot({ type: "jpeg", scale: "css", quality: 70, clip, path: testInfo.outputPath(`${prefix}-editing.jpg`) });
                // Scan opaque ink, excluding the purple shape and the separate selection layer.
                const ink = () => scene.evaluate((node, clip) => {
                  const canvas = node as HTMLCanvasElement;
                  const rect = canvas.getBoundingClientRect();
                  const xRatio = rect.width / canvas.width;
                  const yRatio = rect.height / canvas.height;
                  const xOffset = Math.floor(clip.x / xRatio);
                  const yOffset = Math.floor(clip.y / yRatio);
                  const width = Math.ceil(clip.width / xRatio);
                  const height = Math.ceil(clip.height / yRatio);
                  const data = canvas.getContext("2d")!.getImageData(xOffset, yOffset, width, height).data;
                  let left = width, right = -1, top = height, bottom = -1;
                  for (let y = 0; y < height; y++) {
                    for (let x = 0; x < width; x++) {
                      const i = (y * width + x) * 4;
                      if (data[i] > 135 || data[i + 1] > 125 || data[i + 2] > 155 || data[i + 3] < 240) continue;
                      left = Math.min(left, x);
                      right = Math.max(right, x);
                      top = Math.min(top, y);
                      bottom = Math.max(bottom, y);
                    }
                  }
                  return {
                    left: rect.left + (left + xOffset) * xRatio, right: rect.left + (right + 1 + xOffset) * xRatio,
                    top: rect.top + (top + yOffset) * yRatio, bottom: rect.top + (bottom + 1 + yOffset) * yRatio,
                  };
                }, clip);
                await expect.poll(async () => {
                  const pixels = await ink();
                  return pixels.right - pixels.left;
                }).toBeGreaterThan(0);
                const pixels = await ink();
                expect(pixels.left).toBeGreaterThanOrEqual(box.x - 2);
                expect(pixels.right).toBeLessThanOrEqual(box.x + box.width + 2);
                expect(pixels.top).toBeGreaterThanOrEqual(box.y - 2);
                expect(pixels.bottom).toBeLessThanOrEqual(box.y + box.height + 2);
                expect(Math.abs((pixels.left + pixels.right) / 2 - (box.x + box.width / 2))).toBeLessThanOrEqual(2);
                expect(Math.abs((pixels.top + pixels.bottom) / 2 - (box.y + box.height / 2))).toBeLessThanOrEqual(2);
                await editor.press("Control+Enter");
                await expect(editor).toBeHidden();
                await expect(option).toContainText(sample.split("\n")[0]);
                await expect.poll(ink).toEqual(pixels);
                await page.screenshot({ type: "jpeg", scale: "css", quality: 70, clip, path: testInfo.outputPath(`${prefix}-committed.jpg`) });
                await canvas.press("Control+z");
                await expect(option).not.toContainText(sample.split("\n")[0]);
              }
            }
          }
        } finally {
          const cleanup = await page.request.delete(`/api/rooms/${id}`, { headers });
          expect(cleanup.ok()).toBeTruthy();
        }
      });
    }
  }
});
