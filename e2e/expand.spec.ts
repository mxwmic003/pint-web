import { test, expect, devices, type Browser } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { contrastFails, describeFails } from "./contrast";

// Design batch 1, item 7 (Enzula Design Standard §5.2 "expand the same element"): a pub card grows into its pub page
// with the View Transitions API, and Back shrinks it into the card again. Without the API: a crossfade. Reduce Motion:
// no movement, a 150 ms fade. The names each picture had are recorded when the browser takes it.
const SHOTS = "design/screenshots/7-card-to-page";
const PUB = "The Lamplighter (test)";

async function phone(browser: Browser, opts: Parameters<Browser["newContext"]>[0] = {}, noApi = false) {
  const context = await browser.newContext({ ...devices["iPhone 15"], ...opts });
  await context.addInitScript((noApi) => {
    localStorage.setItem("welcomeDone", "true"); localStorage.setItem("installHintDismissed", "1");
    const d = document as Document & { startViewTransition?: (cb: () => unknown) => { updateCallbackDone: Promise<void> } };
    if (noApi) { delete (Document.prototype as unknown as Record<string, unknown>).startViewTransition; return; }
    const real = d.startViewTransition?.bind(d);
    if (!real) return;
    const seen: { before: string[]; after: string[] }[] = [];
    (window as unknown as { __vt: typeof seen }).__vt = seen;
    const named = () => [...document.querySelectorAll<HTMLElement>("*")].filter((e) => getComputedStyle(e).viewTransitionName === "pub-card")
      .map((e) => e.dataset.testid ?? e.textContent?.trim().slice(0, 40) ?? "");
    d.startViewTransition = (cb) => {
      const rec = { before: named(), after: [] as string[] }; seen.push(rec);
      const t = real(cb);
      t.updateCallbackDone.then(() => { rec.after = named(); });
      return t;
    };
  }, noApi);
  const page = await context.newPage();
  await page.goto("#/prices");
  await page.getByLabel("Search pubs by name").fill(PUB);
  return { context, page };
}

for (const scheme of ["light", "dark"] as const) {
  test(`the tapped card grows into the pub page, and Back shrinks it again (${scheme})`, async ({ browser }) => {
    mkdirSync(SHOTS, { recursive: true });
    const { context, page } = await phone(browser, { colorScheme: scheme });
    const card = page.getByRole("link", { name: new RegExp(`^${PUB.replace(/[()]/g, "\\$&")}`) });
    await expect(card).toBeVisible();
    if (!(await page.evaluate(() => "startViewTransition" in document))) test.skip(true, "this browser has no View Transitions");
    await card.click();
    await page.waitForTimeout(160);
    await page.screenshot({ path: `${SHOTS}/after-mid-grow-${scheme}.png` });
    await expect(page.getByRole("heading", { level: 1, name: PUB })).toBeVisible();
    const grow = await page.evaluate(() => (window as unknown as { __vt: { before: string[]; after: string[] }[] }).__vt.at(-1));
    expect(grow!.before, "only the tapped card is named in the before picture").toHaveLength(1);
    expect(grow!.before[0]).toContain(PUB);
    expect(grow!.after, "the pub page's top is the after picture").toEqual(["pub-top"]);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${SHOTS}/after-page-${scheme}.png` });
    expect(describeFails(await contrastFails(page)), "contrast").toBe("");
    // Back to Explore: the page's top shrinks into the same pub's card
    await page.locator(".pagehead a.back").click();
    await page.waitForTimeout(600);
    const back = await page.evaluate(() => (window as unknown as { __vt: { before: string[]; after: string[] }[] }).__vt.at(-1));
    expect(back!.before).toEqual(["pub-top"]);
    expect(back!.after.length).toBeLessThanOrEqual(1);   // the card, if it's on the screen it goes back to
    // nothing keeps the name afterwards (so the next tap can't clash)
    expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("*")].filter((e) => getComputedStyle(e).viewTransitionName === "pub-card").length)).toBe(0);
    await context.close();
  });
}

test("the pub page shows at once with what the list had (no loading glass)", async ({ browser }) => {
  const { context, page } = await phone(browser);
  await page.route("**/rest/v1/pubs?*id=eq.*", async (route) => { await new Promise((r) => setTimeout(r, 1500)); await route.continue(); });
  await page.getByRole("link", { name: new RegExp(`^${PUB.replace(/[()]/g, "\\$&")}`) }).click();
  await expect(page.getByRole("heading", { level: 1, name: PUB })).toBeVisible({ timeout: 1000 });
  await context.close();
});

test("no View Transitions: the page's top crossfades in", async ({ browser }) => {
  const { context, page } = await phone(browser, {}, true);
  expect(await page.evaluate(() => document.documentElement.dataset.noVt)).toBe("1");
  await page.getByRole("link", { name: new RegExp(`^${PUB.replace(/[()]/g, "\\$&")}`) }).click();
  const top = page.getByTestId("pub-top");
  await expect(top).toBeVisible();
  expect(await top.evaluate((e) => [getComputedStyle(e).animationName, getComputedStyle(e).animationDuration])).toEqual(["pub-enter", "0.28s"]);
  await context.close();
});

test("Reduce Motion: no growing, a 150 ms fade", async ({ browser }) => {
  const { context, page } = await phone(browser, { reducedMotion: "reduce" });
  await page.getByRole("link", { name: new RegExp(`^${PUB.replace(/[()]/g, "\\$&")}`) }).click();
  const top = page.getByTestId("pub-top");
  await expect(top).toBeVisible();
  expect(await top.evaluate((e) => [getComputedStyle(e).animationName, getComputedStyle(e).animationDuration])).toEqual(["pub-enter", "0.15s"]);
  await context.close();
});
