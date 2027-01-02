import { test, expect, type Page } from "@playwright/test";
import { sampleRows, priceText, moveText } from "../src/lib/opening";

// The signature opening (Standard §5.4, Michael's approved demo of 2 Jan 2027): pieces sprout from the glass, orbit it
// (never off screen), then fly to their own cells on "Cheapest near you", which fill as they land. Tap or Escape skips to
// the filled board; later visits get the short version; Reduce Motion gets a fade with the board already filled.

const SHOTS = "design/screenshots/opening-2jan";
const rows = sampleRows("london");
const fresh = async (page: Page) => { await page.goto("#/welcome"); };

/** The board is exactly the app's picture: every row's name, price, move and crown, in order */
async function expectFilledBoard(page: Page) {
  const board = page.getByTestId("opening-board");
  await expect(board.getByTestId("opening-row")).toHaveCount(rows.length);
  for (const [i, r] of rows.entries()) {
    const row = board.getByTestId("opening-row").nth(i);
    await expect(row.locator(".op-nm")).toHaveText(r.name);
    await expect(row.locator(".op-price")).toHaveText(priceText(r.price, "£"));
    await expect(row.locator(".op-move")).toHaveText(moveText(r.move));
    await expect(row.locator("[data-cell]:not([data-filled])")).toHaveCount(0);
    await expect(row.locator(".op-crown img")).toHaveCount(r.crown ? 1 : 0);
  }
  await expect(board.getByText("SAMPLE PRICES")).toBeVisible();
}

for (const [name, viewport] of [["small phone", { width: 375, height: 667 }], ["large phone", { width: 430, height: 932 }], ["desktop", { width: 1440, height: 900 }]] as const) {
  test(`first visit on a ${name}: sprout, orbit on screen, then each piece fills its own cell (10–14 s)`, async ({ browser }) => {
    const phone = name !== "desktop";
    const context = await browser.newContext({ viewport, deviceScaleFactor: phone ? 3 : 1, isMobile: phone, hasTouch: phone });
    const page = await context.newPage();
    const t0 = Date.now();
    await fresh(page);
    await expect(page.getByTestId("opening")).toBeVisible();
    await expect(page.locator(".op-line")).toHaveAttribute("aria-label", "Your round pint, priced live.");
    // during the orbit: pieces on screen, some in front of the glass and some behind it, and no cell filled yet
    await page.waitForTimeout(4200);
    const seen = { front: 0, back: 0 };
    for (let k = 0; k < 8; k++) {
      const boxes = await page.locator(".op-piece").evaluateAll((els) => els.filter((e) => getComputedStyle(e).opacity !== "0").map((e) => {
        const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, z: getComputedStyle(e).zIndex };
      }));
      expect(boxes.length).toBeGreaterThan(10);
      for (const b of boxes) {
        expect(b.l, "never off the left").toBeGreaterThanOrEqual(-2);
        expect(b.r, "never off the right").toBeLessThanOrEqual(viewport.width + 2);
        expect(b.b, "never off the bottom").toBeLessThanOrEqual(viewport.height + 2);
        if (b.z === "4") seen.front++; if (b.z === "1") seen.back++;
      }
      await page.waitForTimeout(250);
    }
    expect(seen.front, "some pass in front of the glass").toBeGreaterThan(0);
    expect(seen.back, "some pass behind it").toBeGreaterThan(0);
    await expect(page.locator(".op-cell[data-filled]")).toHaveCount(0);
    // then the board fills, piece by piece, and the sentence and button come in
    await expect(page.locator(".opening.done")).toBeVisible({ timeout: 12_000 });
    const took = Date.now() - t0;
    expect(took).toBeGreaterThan(9_000); expect(took).toBeLessThan(15_500);
    await expectFilledBoard(page);
    await expect(page.locator(".op-line s")).toHaveText("round");
    await expect(page.locator(".op-line")).toHaveText("Your round pint, priced live.");
    await expect(page.getByTestId("opening-begin")).toHaveText("Let’s begin");
    expect(await page.locator(".op-piece").evaluateAll((els) => els.every((e) => getComputedStyle(e).opacity === "0"))).toBe(true);   // all faded out
    // and the whole stage fits the screen, glass included
    const stage = await page.getByTestId("opening").boundingBox();
    expect(stage!.height).toBeLessThanOrEqual(viewport.height + 1);
    await page.screenshot({ path: `${SHOTS}/end-${name.replace(" ", "-")}-light.png` });
    await context.close();
  });
}

test("Escape skips to the filled board at once; Let's begin brings up the choices", async ({ page }) => {
  await fresh(page);
  await page.waitForTimeout(1500);
  await page.keyboard.press("Escape");
  await expect(page.locator(".opening.done")).toBeVisible({ timeout: 1000 });
  await expectFilledBoard(page);
  await page.getByTestId("opening-begin").click();
  await expect(page.getByTestId("welcome-explore")).toBeInViewport();
  await expect(page.getByTestId("welcome-explore")).toBeFocused();
});

test("a tap anywhere skips too; a later visit plays the short version (2–3 s) and says Continue", async ({ page }) => {
  await fresh(page);
  await page.waitForTimeout(2500);
  await page.mouse.click(30, 200);
  await expect(page.locator(".opening.done")).toBeVisible({ timeout: 1000 });
  await expectFilledBoard(page);
  await page.reload();
  const t0 = Date.now();
  await expect(page.locator(".op-line")).toHaveText("Your round pint, priced live.");   // whole at once
  await expect(page.locator(".opening.done")).toBeVisible({ timeout: 4000 });
  const took = Date.now() - t0;
  expect(took).toBeLessThan(3600);
  await expectFilledBoard(page);
  await expect(page.getByTestId("opening-begin")).toHaveText("Continue");
});

test("Reduce Motion: a fade, with the board already filled and the line whole", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 393, height: 852 } });
  const page = await context.newPage();
  await fresh(page);
  await expect(page.locator(".opening.done")).toBeVisible({ timeout: 1500 });
  await expectFilledBoard(page);
  await expect(page.locator(".op-line")).toHaveText("Your round pint, priced live.");
  await expect(page.locator(".op-line s")).toHaveText("round");
  await context.close();
});

test("end state in dark mode", async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: "dark", viewport: { width: 393, height: 852 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await fresh(page);
  await page.keyboard.press("Escape");
  await expectFilledBoard(page);
  await page.screenshot({ path: `${SHOTS}/end-phone-dark.png` });
  await context.close();
});
