import { test, expect, devices, type Locator } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { contrastFails, describeFails } from "./contrast";

// Design batch 1, item 4 (Enzula Design Standard §5.1 #4): in every segmented control the highlight is one pill that
// glides to the tapped item over --motion-standard (280 ms); with Reduce Motion it moves at once. Visitor only.
const SHOTS = "design/screenshots/4-pill-glide";
const pill = (box: Locator) => box.evaluate((b) => {
  const s = getComputedStyle(b, "::before");
  return { x: new DOMMatrix(s.transform).m41, w: parseFloat(s.width), duration: s.transitionDuration.split(",")[0].trim(), opacity: s.opacity };
});
const chosenLeft = (box: Locator) => box.evaluate((b) =>
  (b.querySelector(':scope > :is(.on, [aria-pressed="true"], [aria-selected="true"], [aria-checked="true"], [aria-expanded="true"])') as HTMLElement).offsetLeft);

for (const scheme of ["light", "dark"] as const) {
  test(`Settings › Appearance: the pill glides to the tapped choice (${scheme})`, async ({ browser }) => {
    mkdirSync(SHOTS, { recursive: true });
    const context = await browser.newContext({ ...devices["iPhone 15"], colorScheme: scheme });
    await context.addInitScript(() => localStorage.setItem("welcomeDone", "true"));
    const page = await context.newPage();
    await page.goto("#/account/settings");
    const box = page.getByRole("group", { name: "Appearance" });
    await expect(box).toHaveClass(/glide-ready/);
    const start = await pill(box);
    expect(start.opacity).toBe("1");
    expect(start.duration).toBe("0.28s");
    expect(start.x).toBe(await chosenLeft(box));
    await box.getByRole("button", { name: "Light" }).click();
    await page.waitForTimeout(90);                                           // mid-glide: between the two
    const mid = await pill(box);
    await box.screenshot({ path: `${SHOTS}/after-mid-glide-${scheme}.png` });
    await page.waitForTimeout(400);
    const end = await pill(box);
    expect(end.x).toBe(await chosenLeft(box));
    expect(mid.x).toBeGreaterThan(start.x);
    expect(mid.x).toBeLessThan(end.x);
    await box.screenshot({ path: `${SHOTS}/after-settled-${scheme}.png` });
    expect(describeFails(await contrastFails(page)), "contrast").toBe("");
    await context.close();
  });
}

test("Explore: Map ↔ For you glides on the map, and List → Map carries the pill to the next page", async ({ browser }) => {
  const context = await browser.newContext({ ...devices["iPhone 15"] });
  await context.addInitScript(() => localStorage.setItem("welcomeDone", "true"));
  const page = await context.newPage();
  await page.goto("#/prices");
  const sw = page.getByRole("group", { name: "Show the pubs as" });
  await expect(sw).toHaveClass(/glide-ready/);
  const onList = await pill(sw);
  await sw.getByRole("button", { name: "Map", exact: true }).click();
  await expect(page).toHaveURL(/#\/map$/);
  const sw2 = page.getByRole("group", { name: "Show the pubs as" });
  await expect(sw2).toHaveClass(/glide-ready/);
  await page.waitForTimeout(400);
  const onMap = await pill(sw2);
  expect(onMap.x).toBeGreaterThan(onList.x);
  await sw2.getByTestId("nav-foryou-toggle").click();
  await expect(sw2.getByTestId("nav-foryou-toggle")).toHaveAttribute("aria-expanded", "true");
  await page.waitForTimeout(400);
  const onForYou = await pill(sw2);
  expect(onForYou.x).toBe(await sw2.getByTestId("nav-foryou-toggle").evaluate((b) => (b as HTMLElement).offsetLeft));   // glided to For you
  await sw2.screenshot({ path: `${SHOTS}/after-explore-for-you-light.png` });
  await context.close();
});

test("Reduce Motion: the pill moves at once", async ({ browser }) => {
  const context = await browser.newContext({ ...devices["iPhone 15"], reducedMotion: "reduce" });
  await context.addInitScript(() => localStorage.setItem("welcomeDone", "true"));
  const page = await context.newPage();
  await page.goto("#/account/settings");
  const box = page.getByRole("group", { name: "Appearance" });
  await expect(box).toHaveClass(/glide-ready/);
  expect((await pill(box)).duration).toBe("0s");
  await box.getByRole("button", { name: "Dark" }).click();
  expect((await pill(box)).x).toBe(await chosenLeft(box));
  await context.close();
});
