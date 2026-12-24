import { test, expect, devices, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { contrastFails, describeFails } from "./contrast";

// Design batch 1, item 6 (Enzula Design Standard §5.1 #16): one toast stack for every confirmation. Toasts stack behind
// each other like cards and open out on hover, keyboard focus or a tap; each goes after 5 s (paused while open).
// The real ones are checked where they happen (newnav "Saved 8/10 · Undo", owner "Saved ✓", rounds, wallet "Copied").
const SHOTS = "design/screenshots/6-toast-stack";

async function phone(browser: import("@playwright/test").Browser, opts: Parameters<import("@playwright/test").Browser["newContext"]>[0] = {}) {
  const context = await browser.newContext({ ...devices["iPhone 15"], ...opts });
  await context.addInitScript(() => { localStorage.setItem("welcomeDone", "true"); localStorage.setItem("installHintDismissed", "1"); });
  const page = await context.newPage();
  await page.goto("#/prices");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  return { context, page };
}
const show = (page: Page, t: unknown) => page.evaluate((x) => (window as unknown as { __toast: (t: unknown) => number }).__toast(x), t);

for (const scheme of ["light", "dark"] as const) {
  test(`three toasts stack, open on a tap, and read in ${scheme}`, async ({ browser }) => {
    mkdirSync(SHOTS, { recursive: true });
    const { context, page } = await phone(browser, { colorScheme: scheme });
    await show(page, { text: "Copied", ms: 60_000 });
    await show(page, { text: "Deal added.", ms: 60_000 });
    await page.evaluate(() => (window as unknown as { __toast: (t: unknown) => number }).__toast({ text: "Saved 7/10", ms: 60_000, action: { label: "Undo", run: () => {} } }));
    const cards = page.getByTestId("toast");
    await expect(cards).toHaveCount(3);
    const stack = page.getByTestId("toasts");
    await expect(stack).not.toHaveAttribute("data-open", "1");
    // closed: the newest in front (first in the page), the older two peek out above it, smaller
    await expect(cards.nth(0)).toHaveAttribute("data-depth", "0");
    await expect(cards.nth(2)).toHaveAttribute("data-depth", "2");
    await page.waitForTimeout(400);
    const front = (await cards.nth(0).boundingBox())!, back = (await cards.nth(2).boundingBox())!;
    expect(back.y).toBeLessThan(front.y);
    expect(front.y - back.y).toBeLessThan(30);
    expect(back.width).toBeLessThan(front.width);
    await page.screenshot({ path: `${SHOTS}/after-closed-${scheme}.png` });
    // only the front one is read out and reachable while closed
    await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
    await expect(cards.nth(2)).toHaveAttribute("aria-hidden", "true");
    // a tap opens it out into a column
    await cards.nth(0).locator(".toast-text").tap();
    await expect(stack).toHaveAttribute("data-open", "1");
    await page.waitForTimeout(400);
    const open = await Promise.all([0, 1, 2].map(async (i) => (await cards.nth(i).boundingBox())!));
    expect(open[1].y + open[1].height).toBeLessThanOrEqual(open[0].y + 1);   // older ones above the newest
    expect(open[2].y + open[2].height).toBeLessThanOrEqual(open[1].y + 1);
    await page.screenshot({ path: `${SHOTS}/after-open-${scheme}.png` });
    expect(describeFails(await contrastFails(page)), "contrast").toBe("");
    await context.close();
  });
}

test("each goes after 5 s, but not while the stack is open; the same key replaces", async ({ browser }) => {
  const { context, page } = await phone(browser);
  await show(page, { text: "Saved 7/10", key: "pour" });
  await show(page, { text: "Saved 8/10", key: "pour" });
  const cards = page.getByTestId("toast");
  await expect(cards).toHaveCount(1);
  await expect(cards).toHaveText("Saved 8/10");
  await cards.locator(".toast-text").tap();                       // open: the clock stops
  await page.waitForTimeout(6000);
  await expect(cards).toHaveCount(1);
  await cards.locator(".toast-text").tap();                       // closed again: it goes soon after
  await expect(cards).toHaveCount(0, { timeout: 7000 });
  await context.close();
});

test("Undo runs, then the toast goes; screen readers hear the words once", async ({ browser }) => {
  const { context, page } = await phone(browser);
  await page.evaluate(() => {
    const w = window as unknown as { __toast: (t: unknown) => number; undone?: boolean };
    w.__toast({ text: "Saved 7/10", said: "Saved, 7 out of 10", action: { label: "Undo", run: () => { w.undone = true; } } });
  });
  await expect(page.getByTestId("toast-said")).toHaveText(/Saved, 7 out of 10/);
  await page.getByRole("button", { name: "Undo" }).tap();
  expect(await page.evaluate(() => (window as unknown as { undone?: boolean }).undone)).toBe(true);
  await expect(page.getByTestId("toast")).toHaveCount(0);
  await context.close();
});

test("Reduce Motion: no sliding or scaling, a crossfade", async ({ browser }) => {
  const { context, page } = await phone(browser, { reducedMotion: "reduce" });
  await show(page, { text: "Copied", ms: 60_000 });
  const card = page.getByTestId("toast");
  await expect(card).toBeVisible();
  const transition = await card.evaluate((e) => [getComputedStyle(e).transitionProperty, getComputedStyle(e).transitionDuration]);
  expect(transition[0]).toBe("opacity");
  expect(transition[1]).toBe("0.15s");
  await context.close();
});
