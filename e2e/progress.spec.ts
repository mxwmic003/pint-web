import { test, expect, devices, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { authFile } from "./helpers";
import { contrastFails, describeFails } from "./contrast";

// Design batch 1, item 5 (Enzula Design Standard §5.1 #6 and #18): Send price and the menu photo go button → progress
// → tick, keeping their size. The report and the photo are answered here (faked), so nothing changes on TEST.
const SHOTS = "design/screenshots/5-progress";

async function openPub(page: Page, name: string) {
  await page.goto("#/prices");
  await page.getByLabel("Search pubs by name").fill(name);
  await page.getByRole("link", { name: new RegExp(`^${name.replace(/[()]/g, "\\$&")}`) }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

for (const scheme of ["light", "dark"] as const) {
  test(`Send price: the button fills, then a tick, then back (${scheme})`, async ({ browser }) => {
    mkdirSync(SHOTS, { recursive: true });
    const context = await browser.newContext({ ...devices["iPhone 15"], colorScheme: scheme, storageState: authFile("A") });
    await context.addInitScript(() => { localStorage.setItem("welcomeDone", "true"); localStorage.setItem("installHintDismissed", "1"); });
    const page = await context.newPage();
    let release!: () => void;
    const held = new Promise<void>((r) => { release = r; });
    await page.route("**/rest/v1/price_reports*", async (route) => { await held; await route.fulfill({ status: 201, body: "" }); });
    await openPub(page, "The Lamplighter (test)");
    await page.getByRole("button", { name: /Report a price/ }).click();
    const form = page.getByRole("region", { name: "Report a price" });
    await form.getByLabel("Drink").fill("Guinness");
    await form.getByLabel(/Price for a pint/).fill("6.50");
    const button = form.locator(".progress-button");
    const size = await button.boundingBox();
    await button.click();
    await expect(button).toHaveAttribute("data-state", "working");
    await expect(button).toHaveText("Sending…");
    await expect(button).toBeDisabled();
    await page.waitForTimeout(600);
    await button.screenshot({ path: `${SHOTS}/after-working-${scheme}.png` });
    const during = await button.boundingBox();
    expect([during!.width, during!.height]).toEqual([size!.width, size!.height]);   // keeps its size
    release();
    await expect(button).toHaveAttribute("data-state", "done");
    await expect(button).toHaveText("Sent");
    await expect(button.locator(".pb-tick")).toBeVisible();
    await page.waitForTimeout(700);
    await button.screenshot({ path: `${SHOTS}/after-done-${scheme}.png` });
    expect(describeFails(await contrastFails(page)), "contrast").toBe("");
    await expect(button).toHaveAttribute("data-state", "idle", { timeout: 3000 });
    await expect(button).toHaveText("Send price");
    await context.close();
  });
}

test("a failed send goes straight back to the button, with the message", async ({ browser }) => {
  const context = await browser.newContext({ ...devices["iPhone 15"], storageState: authFile("A") });
  await context.addInitScript(() => localStorage.setItem("welcomeDone", "true"));
  const page = await context.newPage();
  await page.route("**/rest/v1/price_reports*", (route) => route.fulfill({ status: 400, json: { message: "That price looks wrong." } }));
  await openPub(page, "The Lamplighter (test)");
  await page.getByRole("button", { name: /Report a price/ }).click();
  const form = page.getByRole("region", { name: "Report a price" });
  await form.getByLabel("Drink").fill("Guinness");
  await form.getByLabel(/Price for a pint/).fill("6.50");
  await form.getByRole("button", { name: "Send price" }).click();
  await expect(form.getByRole("status")).toBeVisible();
  await expect(form.locator(".progress-button")).toHaveAttribute("data-state", "idle");
  await context.close();
});

test("the menu photo: Reading the photo… fills, then Photo read with a tick", async ({ browser }) => {
  const context = await browser.newContext({ ...devices["iPhone 15"], storageState: authFile("A") });
  await context.addInitScript(() => localStorage.setItem("welcomeDone", "true"));
  const page = await context.newPage();
  let release!: () => void;
  const held = new Promise<void>((r) => { release = r; });
  await page.route("**/functions/v1/read-menu", async (route) => { await held; await route.fulfill({ json: { refused: false, drinks: [{ name: "Guinness", price: 6.4 }], points: 0, status: "pending", message: "Thanks: 1 price read." } }); });
  await openPub(page, "The Lamplighter (test)");
  const group = page.getByRole("group", { name: "Photograph the menu or a receipt" });
  await group.scrollIntoViewIfNeeded();
  // a tiny valid JPEG-able image (a 1×1 PNG) from this test
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  await group.getByLabel("Choose a photo of the menu").setInputFiles({ name: "menu.png", mimeType: "image/png", buffer: png });
  const bar = group.locator(".progress-button.as-bar");
  await expect(bar).toHaveAttribute("data-state", "working");
  await expect(bar).toHaveText("Reading the photo…");
  release();
  await expect(bar).toHaveAttribute("data-state", "done");
  await expect(bar).toHaveText("Photo read");
  await bar.screenshot({ path: `${SHOTS}/after-photo-done-light.png` });
  await expect(group.getByTestId("photo-result")).toBeVisible();
  await context.close();
});

test("Reduce Motion: no fill or drawing, the states just change", async ({ browser }) => {
  const context = await browser.newContext({ ...devices["iPhone 15"], reducedMotion: "reduce", storageState: authFile("A") });
  await context.addInitScript(() => localStorage.setItem("welcomeDone", "true"));
  const page = await context.newPage();
  await page.route("**/rest/v1/price_reports*", (route) => route.fulfill({ status: 201, body: "" }));
  await openPub(page, "The Lamplighter (test)");
  await page.getByRole("button", { name: /Report a price/ }).click();
  const form = page.getByRole("region", { name: "Report a price" });
  await form.getByLabel("Drink").fill("Guinness");
  await form.getByLabel(/Price for a pint/).fill("6.50");
  await form.getByRole("button", { name: "Send price" }).click();
  const tick = form.locator(".pb-tick circle");
  await expect(tick).toBeVisible();
  expect(await tick.evaluate((c) => getComputedStyle(c).animationName)).toBe("none");
  await context.close();
});
