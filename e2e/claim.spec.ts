import { test, expect } from "@playwright/test";
import { accounts, personOnIPhone, testValue } from "./helpers";

// Claim your bar and Not a bar (44c, PARITY gap 14, 13 Dec). A drinker asks to manage a bar that isn't on Pint Trader;
// it waits in the QC hub (test account OWNER is the test admin), where linking needs a note saying how it was checked.
// Nothing is linked here (that would make B the owner of a seed pub); the claim is declined, and everything planted is
// removed afterwards.
const BAR = "Long Street Bar CPT (test)";
const pubId = (name: string) => testValue("select id from pubs where name = :'n'", { n: name });
const clearClaims = () => testValue("delete from pub_claims where user_id = (select id from auth.users where email = :'b')", { b: accounts.B.email });

test("signed out: the claim link on a bar that isn't on Pint Trader asks you to sign in; none on a bar that is", async ({ page }) => {
  await page.goto(`#/prices/pub/${pubId(BAR)}`);
  await page.getByTestId("claim-bar-link").click();
  await expect(page.getByRole("heading", { name: "Claim your bar" })).toBeVisible();
  await expect(page.getByTestId("claim-sign-in")).toHaveText("Sign in on the Me tab to claim your bar. The bar is linked to your account.");
  await expect(page.getByTestId("claim-send")).toHaveCount(0);

  await page.goto(`#/prices/pub/${pubId("The Lamplighter (test)")}`);   // on Pint Trader: it has an owner
  await expect(page.getByRole("heading", { name: "The Lamplighter (test)" })).toBeVisible();
  await expect(page.getByTestId("claim-bar-link")).toHaveCount(0);
});

test("B claims a bar: plain refusals, then Request sent; the admin sees it, linking needs a note, and declines it", async ({ browser }) => {
  clearClaims();
  try {
    const { context, page } = await personOnIPhone(browser, "B");
    await page.goto(`#/prices/pub/${pubId(BAR)}`);
    await page.getByTestId("claim-bar-link").click();
    await expect(page.getByRole("heading", { name: `Run ${BAR}?` })).toBeVisible();
    await expect(page.getByText("Ask to manage it on Pint Trader: list your prices free and see how your bar is doing.")).toBeVisible();
    await expect(page.getByText("We'll phone the bar on its public number to check it's you, then link it to your account. Nothing changes until then.")).toBeVisible();
    await expect(page.getByText("A phone number or an email (or both). Only our team sees them.")).toBeVisible();
    // every field the same height (iPhone Safari drew the role list shorter, 13 Dec)
    const h = async (id: string) => Math.round((await page.getByTestId(id).boundingBox())!.height);
    expect(await h("claim-role")).toBe(await h("claim-name"));

    await page.getByTestId("claim-send").click();                                     // the server's own words
    await expect(page.getByTestId("claim-error")).toHaveText("Enter your name");
    await page.getByTestId("claim-name").fill("Web Claim Test");
    await page.getByTestId("claim-role").selectOption("manager");
    await page.getByTestId("claim-send").click();
    await expect(page.getByTestId("claim-error")).toHaveText("Give a phone number or an email so we can reach you");
    await page.getByTestId("claim-email").fill("not-an-email");
    await page.getByTestId("claim-send").click();
    await expect(page.getByTestId("claim-error")).toHaveText("That email doesn't look right");
    await page.getByTestId("claim-email").fill("");
    await page.getByTestId("claim-phone").fill("+27 21 555 0100");
    await page.getByTestId("claim-send").click();
    await expect(page.getByTestId("claim-status")).toHaveText("Thanks. We'll phone the bar on its public number to check, then link it to your account. It then shows in Me › Manage my pubs.");
    expect(testValue("select role || ' ' || phone || ' ' || status from pub_claims where user_id = (select id from auth.users where email = :'b')", { b: accounts.B.email }))
      .toBe("manager +27215550100 open");

    await page.reload();                                                             // coming back later
    const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    await expect(page.getByTestId("claim-status")).toHaveText(`Request sent ${today}. We'll phone the bar to check, then link it.`);
    await context.close();

    // the admin: Bar claims, the details given, and the reminder to phone the bar's own number
    const o = await personOnIPhone(browser, "OWNER");
    await o.page.goto("#/admin");
    const item = o.page.getByRole("region", { name: "Review queue" }).getByRole("listitem", { name: "Bar claims: Claim: Web Claim Test (manager)" });
    await expect(item).toBeVisible({ timeout: 15_000 });
    await expect(item).toContainText("Phone the bar on its public number (not the number given here) to check, then link or decline.");
    await expect(item).toContainText("Phone given");
    await expect(item).toContainText("+27215550100");
    const link = item.getByRole("button", { name: "Phoned the bar: link them" });
    await expect(link).toBeDisabled();                                                // a note is needed to link
    await item.getByLabel("How you checked (needed to link)").fill("test: not linking");
    await expect(link).toBeEnabled();
    await item.getByRole("button", { name: "Decline" }).click();
    await expect(item).toHaveCount(0);
    expect(testValue("select status from pub_claims where user_id = (select id from auth.users where email = :'b')", { b: accounts.B.email })).toBe("declined");
    expect(testValue("select count(*) from pubs where name = :'n' and owner_id is not null", { n: BAR })).toBe("0");
    await o.context.close();
  } finally {
    clearClaims();
    testValue("delete from qc_reviews where kind = 'pub_claim' and note = 'test: not linking'");
  }
});

test("Not a bar: an imported venue hidden by the import check; the admin says it's a bar and it shows again; Clear website, keep the bar", async ({ browser }) => {
  const name = "Web Not A Bar Test (test)", WRONG = "Web Wrong Website Test (test)", BARE = "Web No Website Test (test)";
  const names = "pubs where name in (:'n', :'w', :'b')";
  const cleanUp = () => testValue(`delete from qc_reviews where kind = 'not_a_bar' and ref_id in (select 'flag:' || id from qc_flags where kind = 'not_a_bar' and pub_id in (select id from ${names}));
    delete from qc_flags where kind = 'not_a_bar' and pub_id in (select id from ${names});
    delete from ${names};`, { n: name, w: WRONG, b: BARE });
  const plant = (n: string, website: string | null) => testValue(`with p as (insert into pubs (name, area, latitude, longitude, city_id, source, source_id, website)
    values (:'n', 'City Bowl', -33.92, 18.42, 'cape-town', 'overture', :'s', nullif(:'u', '')) returning id) select id from p`,
    { n, s: `web-test-${n.toLowerCase().replace(/[^a-z]+/g, "-")}`, u: website ?? "" });
  cleanUp();
  try {
    const id = testValue(`with p as (insert into pubs (name, area, latitude, longitude, city_id, source, source_id, website)
      values (:'n', 'City Bowl', -33.92, 18.42, 'cape-town', 'overture', 'web-test-not-a-bar', 'https://example.com') returning id) select id from p`, { n: name });
    expect(testValue("select public.hide_not_a_bar(:'i', 'Test: a tour company')", { i: id })).toBe("hidden");

    const o = await personOnIPhone(browser, "OWNER");
    await o.page.goto("#/admin");
    const item = o.page.getByRole("region", { name: "Review queue" })
      .getByRole("listitem", { name: /^Not a bar\? \(open-data venues\): Not a bar\? Hidden by the import check$/ })
      .filter({ hasText: "Test: a tour company" });
    await expect(item).toBeVisible({ timeout: 15_000 });
    await expect(item).toContainText("https://example.com");
    await expect(item.getByRole("button", { name: "Not a bar: keep it hidden" })).toBeEnabled();   // no note needed here
    await item.getByRole("button", { name: "It's a bar: show it" }).click();
    await expect(item).toHaveCount(0);
    expect(testValue("select removed_at is null from pubs where id = :'i'", { i: id })).toBe("t");

    // 44d: a real bar with the wrong website: one tap clears the website and shows the bar. With no website, no button
    const wrong = plant(WRONG, "https://example.org/a-charity");
    const bare = plant(BARE, null);
    expect(testValue("select public.hide_not_a_bar(:'i', 'Test: website is a charity')", { i: wrong })).toBe("hidden");
    expect(testValue("select public.hide_not_a_bar(:'i', 'Test: a lodge, no website')", { i: bare })).toBe("hidden");
    await o.page.reload();
    const queue = o.page.getByRole("region", { name: "Review queue" });
    const w = queue.getByRole("listitem").filter({ hasText: "Test: website is a charity" });
    await expect(w).toBeVisible({ timeout: 15_000 });
    if (process.env.QC_SHOTS) for (const scheme of ["light", "dark"] as const) {   // design/k-screenshots
      await o.page.emulateMedia({ colorScheme: scheme });
      await w.scrollIntoViewIfNeeded();
      await o.page.waitForTimeout(600);
      await w.screenshot({ path: `${process.env.QC_SHOTS}/qc-clear-website-${scheme}.png` });
    }
    await w.getByRole("button", { name: "Clear website, keep the bar" }).click();
    await expect(w).toHaveCount(0);
    expect(testValue("select (removed_at is null) || ' ' || coalesce(website, 'none') from pubs where id = :'i'", { i: wrong })).toBe("true none");
    const b = queue.getByRole("listitem").filter({ hasText: "Test: a lodge, no website" });
    await expect(b).toBeVisible();
    await expect(b.getByRole("button", { name: "Clear website, keep the bar" })).toHaveCount(0);
    await b.getByRole("button", { name: "Not a bar: keep it hidden" }).click();
    await expect(b).toHaveCount(0);
    await o.context.close();
  } finally {
    cleanUp();
  }
});
