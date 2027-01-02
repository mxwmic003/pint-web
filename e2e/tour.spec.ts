import { test, expect, devices, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { openForYou } from "./helpers";
import { contrastFails, describeFails } from "./contrast";

// The optional walkthrough (Standard §5.3), the app's steps and words (agreed with Chat 2, 2 Jan 2027): offered once
// after the welcome, 5 steps over the real controls with the rest dimmed, Skip remembered, What next?, Complete setup on
// For you, Help in Settings and behind the ? on Me. Nothing is sent to the server.
test.use({ ...devices["iPhone 15"] });
const SHOTS = "design/screenshots/walkthrough-2jan";

async function fromWelcome(page: Page) {
  await page.goto("#/welcome");
  await page.getByRole("button", { name: "Explore pubs near me" }).click();
  await expect(page).toHaveURL(/#\/map$/);
}

for (const scheme of ["light", "dark"] as const) {
  test(`offered once after the welcome; 5 steps; Skip is remembered; Done, then What next? (${scheme})`, async ({ browser }) => {
    mkdirSync(SHOTS, { recursive: true });
    const context = await browser.newContext({ ...devices["iPhone 15"], colorScheme: scheme });
    const page = await context.newPage();
    const sent: string[] = [];
    page.on("request", (r) => { if (/tour|walkthrough/i.test(r.url() + (r.postData() ?? ""))) sent.push(r.url()); });
    await fromWelcome(page);
    const offer = page.getByTestId("tour-offer");
    await expect(offer.getByRole("heading", { name: "Want a quick look around?" })).toBeVisible();
    await expect(offer).toContainText("5 short steps over the real app: Explore, I'm here, rating, the Market and Me. It's always in Settings › Help later.");
    await page.screenshot({ path: `${SHOTS}/1-offer-${scheme}.png` });
    await offer.getByRole("button", { name: "Show me around (about 2 min)" }).click();

    const step = page.getByRole("dialog", { name: "Step 1 of 5. Explore" });
    await expect(step).toBeVisible();
    await expect(step).toBeFocused();
    await expect(step).toContainText("Every pub near you with its pint prices");
    await step.getByRole("button", { name: "Next" }).click();
    const two = page.getByRole("dialog", { name: "Step 2 of 5. I'm here" });
    await expect(two).toContainText("only the pub is sent, never where you are");
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/2-im-here-${scheme}.png` });
    expect(describeFails(await contrastFails(page)), "contrast").toBe("");
    await page.keyboard.press("Enter");                                    // Return = Next
    const three = page.getByRole("dialog", { name: "Step 3 of 5. Pour to rate" });
    await expect(three.getByTestId("tour-sample")).toHaveText("7/10 · SAMPLE · nothing is saved");
    await page.keyboard.press("ArrowLeft");                                // ← = Back
    await expect(two).toBeVisible();
    await page.keyboard.press("Escape");                                   // Esc = Skip, remembered
    await expect(page.getByTestId("tour")).toHaveCount(0);

    await page.goto("#/account");
    await page.getByTestId("me-help").click();                             // the ? next to Me's gear
    const help = page.getByTestId("help");
    await help.getByRole("button", { name: "Carry on with the tour (step 2 of 5)" }).click();
    await expect(two).toBeVisible();
    for (const n of [2, 3, 4]) await page.getByRole("dialog", { name: new RegExp(`^Step ${n} of 5`) }).getByRole("button", { name: "Next" }).click();
    const five = page.getByRole("dialog", { name: "Step 5 of 5. Me" });
    await expect(five).toContainText("This tour is always in Settings › Help, or tap ? on Me.");
    await five.getByRole("button", { name: "Done" }).click();

    const next = page.getByRole("dialog", { name: "What next?" });
    for (const t of ["Create an account", "Find a good-value pint near you", "Report a price where you are", "Try the practice market"]) await expect(next).toContainText(t);
    await expect(next).not.toContainText("Add a friend");                  // guests: no friends yet
    await page.screenshot({ path: `${SHOTS}/3-what-next-${scheme}.png` });
    await next.getByRole("button", { name: "Decide later" }).click();
    await expect(next).toHaveCount(0);

    // Complete setup on For you: the tour ticked; ✕ hides it; Help's switch brings it back
    const panel = await openForYou(page);
    const setup = panel.getByTestId("complete-setup");
    await expect(setup.getByRole("heading")).toHaveText(/^Complete setup 1\/\d$/);
    await expect(setup.locator(".setup-done")).toHaveText(["Take the quick tour"]);
    await setup.screenshot({ path: `${SHOTS}/4-complete-setup-${scheme}.png` });
    await setup.getByRole("button", { name: "Hide Complete setup" }).click();
    await expect(setup).toHaveCount(0);
    await page.goto("#/account/settings");
    await page.getByTestId("help").getByRole("switch").click();
    await expect((await openForYou(page)).getByTestId("complete-setup")).toBeVisible();

    await page.reload();                                                   // answered: never offered again unasked
    await page.goto("#/map");
    await expect(page.getByTestId("tour-offer")).toHaveCount(0);
    expect(sent).toEqual([]);
    await context.close();
  });
}

test("Not now opens What next?, and Report a price where you are opens I'm here", async ({ page }) => {
  await fromWelcome(page);
  await page.getByTestId("tour-offer").getByRole("button", { name: "Not now" }).click();
  const next = page.getByRole("dialog", { name: "What next?" });
  await next.getByRole("button", { name: /Report a price where you are/ }).click();
  await expect(next).toHaveCount(0);
  await expect(page.getByRole("dialog").first()).toBeVisible();            // the I'm here sheet
});

test("moving on without answering lets the offer go; Reduce Motion: the spotlight fades, no sliding", async ({ browser }) => {
  const context = await browser.newContext({ ...devices["iPhone 15"], reducedMotion: "reduce" });
  const page = await context.newPage();
  await fromWelcome(page);
  await expect(page.getByTestId("tour-offer")).toBeVisible();
  await page.getByRole("link", { name: "Market" }).click();
  await expect(page.getByTestId("tour-offer")).toHaveCount(0);
  await page.goto("#/account/help");
  await page.getByRole("button", { name: "Start the tour from the beginning" }).click();
  await expect(page.locator(".tour-hole")).toHaveCSS("transition-duration", "0s");
  await context.close();
});
