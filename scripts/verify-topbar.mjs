// Layout verification for the top bar + overlays at target widths.
// Usage: node scripts/verify-topbar.mjs [baseUrl]
import { chromium } from "playwright";

const BASE = process.argv[2] || "http://localhost:3123";
const WIDTHS = [1440, 1280, 1024, 768, 390];
const HEIGHT = 900;

const overlaps = (a, b) =>
  a && b && a.x < b.x + b.width && b.x < a.x + a.width &&
  a.y < b.y + b.height && b.y < a.y + a.height;

const box = async (page, sel) => page.locator(sel).first().boundingBox().catch(() => null);
const visible = async (page, sel) => {
  try {
    return await page.locator(sel).first().isVisible();
  } catch {
    return false;
  }
};

const results = [];
for (const width of WIDTHS) {
  // Fresh browser per width: the board opens WebRTC peers per page and a
  // shared browser accumulated too much state (crashed on later widths).
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width, height: HEIGHT } });
  try {
  const roomId = `verify-${width}-${Date.now().toString(36)}`;
  await page.goto(`${BASE}/r/${roomId}`, { waitUntil: "networkidle" });
  // Let the app mount, presence settle, and the empty state appear.
  await page.waitForTimeout(1200);

  const strip = await box(page, ".shadow-toolbar.overflow-x-auto, [class*='overflow-x-auto']");
  const roomPill = await box(page, "[aria-label^='Copy invite link for room']");
  const livePill = await box(page, "[role='status']");
  const avatars = await box(page, "[aria-label='People in this room']");
  const share = await box(page, "[aria-label='Copy share link']");
  const panel = await box(page, "aside");
  const hint = await box(page, "[role='note']");

  const stripVisible = strip && strip.width > 0;
  const checks = [];

  // 1. Toolbar strip must not overlap the side groups.
  for (const [name, b] of [["room pill", roomPill], ["live pill", livePill], ["avatars", avatars], ["share", share]]) {
    if (b && stripVisible) {
      checks.push({
        ok: !overlaps(strip, b),
        msg: `strip vs ${name}: ${overlaps(strip, b) ? "OVERLAP" : "clear"}`,
      });
    }
  }

  // 2. Side groups must not overlap each other.
  const sides = [["room pill", roomPill], ["live pill", livePill], ["avatars", avatars], ["share", share]]
    .filter(([, b]) => b);
  for (let i = 0; i < sides.length; i++) {
    for (let j = i + 1; j < sides.length; j++) {
      checks.push({
        ok: !overlaps(sides[i][1], sides[j][1]),
        msg: `${sides[i][0]} vs ${sides[j][0]}: ${overlaps(sides[i][1], sides[j][1]) ? "OVERLAP" : "clear"}`,
      });
    }
  }

  // 3. Tool Settings panel must start below the top bar (56px) + gap.
  if (panel) {
    checks.push({
      ok: panel.y >= 56,
      msg: `settings panel top = ${Math.round(panel.y)}px (need ≥ 56)`,
    });
  }

  // 4. Everything must stay inside the viewport horizontally.
  for (const [name, b] of [["strip", strip], ["room pill", roomPill], ["live pill", livePill], ["avatars", avatars], ["share", share]]) {
    if (b) {
      checks.push({
        ok: b.x >= -1 && b.x + b.width <= width + 1,
        msg: `${name} within viewport (${Math.round(b.x)}..${Math.round(b.x + b.width)} of ${width})`,
      });
    }
  }

  // 5. Hint pill (desktop only) must sit below the bar and never overlap the strip.
  const hintExpected = width >= 768;
  const hintShown = await visible(page, "[role='note']");
  checks.push({
    ok: hintShown === hintExpected,
    msg: `hint ${hintExpected ? "visible on ≥768" : "hidden on <768"} (visible=${hintShown})`,
  });
  if (hint && stripVisible) {
    checks.push({
      ok: !overlaps(hint, strip) && hint.y >= 56,
      msg: `hint below bar & clear of strip (y=${Math.round(hint.y)})`,
    });
  }

  // 6. Hover a tool tooltip → it must render (portal) and hint must hide.
  if (width >= 768) {
    const imageBtn = page.locator("[aria-label^='Image (']");
    await imageBtn.hover();
    await page.waitForTimeout(500);
    const tooltip = await box(page, "[role='tooltip']");
    const hintHidden = hint
      ? await page.locator("[role='note']").evaluate((el) => getComputedStyle(el).opacity === "0")
      : true;
    checks.push({
      ok: !!tooltip,
      msg: tooltip
        ? `image tooltip rendered at ${Math.round(tooltip.x)},${Math.round(tooltip.y)} (in-viewport: ${tooltip.x >= 0 && tooltip.x + tooltip.width <= width && tooltip.y + tooltip.height <= HEIGHT})`
        : "image tooltip MISSING",
    });
    if (tooltip) {
      checks.push({
        ok: tooltip.x >= 0 && tooltip.x + tooltip.width <= width && tooltip.y >= 0 && tooltip.y + tooltip.height <= HEIGHT,
        msg: "tooltip fully inside viewport",
      });
      if (stripVisible) {
        checks.push({
          ok: !overlaps(tooltip, strip),
          msg: "tooltip does not overlap strip",
        });
      }
    }
    checks.push({ ok: hintHidden, msg: "hint hidden while tooltip open" });

    // Click the tool → tooltip must close.
    await imageBtn.click();
    await page.waitForTimeout(300);
    const tooltipAfter = await box(page, "[role='tooltip']");
    checks.push({ ok: !tooltipAfter, msg: "tooltip closes on click" });
  }

  await page.screenshot({ path: `scripts/verify-${width}.png`, fullPage: false }).catch(() => {});
  const failed = checks.filter((c) => !c.ok);
  results.push({ width, checks, failed });
  console.log(`\n=== ${width}px — ${failed.length === 0 ? "PASS" : `${failed.length} FAIL`}`);
  for (const c of checks) console.log(`  ${c.ok ? "✓" : "✗"} ${c.msg}`);
  } catch (err) {
    results.push({ width, checks: [], failed: [{ ok: false, msg: `verification crashed: ${err.message}` }] });
    console.log(`\n=== ${width}px — CRASHED: ${err.message}`);
  }
  await page.close().catch(() => {});
  await browser.close().catch(() => {});
}

const totalFail = results.reduce((n, r) => n + r.failed.length, 0);
console.log(`\n${totalFail === 0 ? "ALL WIDTHS PASS" : `${totalFail} FAILURES`}`);
process.exit(totalFail === 0 ? 0 : 1);
