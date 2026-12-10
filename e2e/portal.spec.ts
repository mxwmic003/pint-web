import { createHmac } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import { accounts, personOnIPhone, testValue } from "./helpers";
// Taps, not clicks, like on an iPhone: WebKit's phone mode sometimes ignores a mouse click.

// The pub portal on the web (39a team, 39b managers, 39c two-step; on the test project). OWNER owns The Lamplighter
// (test), id 165. OWNER invites A as staff and B as a manager with one-time codes; A sees the bar view only; B manages
// the pub, sets up two-step sign-in with a real authenticator code, then gets back in with a backup code; OWNER sees
// the team, the log and the weekly report, adds and removes a game, then removes both. Everything is put back at the end.
test.describe.configure({ mode: "serial" });
const PUB = 165;

/** The authenticator app's 6 digits (RFC 6238: SHA-1, 30 seconds), from the otpauth:// link's secret */
function totpNow(uri: string): string {
  const secret = new URL(uri).searchParams.get("secret")!.replace(/=+$/, "").toUpperCase();
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of secret) bits += alphabet.indexOf(c).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 1000 / 30)));
  const mac = createHmac("sha1", key).update(counter).digest();
  const o = mac[19] & 0xf;
  return String(((mac.readUInt32BE(o) & 0x7fffffff) % 1_000_000)).padStart(6, "0");
}

function putBack() {
  testValue(
    `update pub_members set removed_at = now() where pub_id = ${PUB} and removed_at is null;
     update pub_invites set cancelled_at = now() where pub_id = ${PUB} and used_at is null and cancelled_at is null;
     delete from auth.mfa_factors where user_id in (select id from auth.users where email in (:'a', :'b'));
     delete from two_step_backup_codes where user_id in (select id from auth.users where email in (:'a', :'b'));
     delete from pub_screenings where pub_id = ${PUB} and title like 'Web test game%';
     select 1;`, { a: accounts.A.email, b: accounts.B.email });
}
test.beforeAll(putBack);
test.afterAll(putBack);

async function invite(page: Page, role: "staff" | "manager"): Promise<string> {
  // Notes what reaches the clipboard (the real copy still runs)
  await page.addInitScript(() => {
    const w = window as unknown as { copied: string[] }; w.copied = [];
    const real = navigator.clipboard?.writeText?.bind(navigator.clipboard);
    if (real) navigator.clipboard.writeText = (t: string) => { w.copied.push(t); return real(t); };
    const exec = document.execCommand.bind(document);
    document.execCommand = (c: string, ...rest: unknown[]) => {
      if (c === "copy") w.copied.push((document.activeElement as HTMLTextAreaElement)?.value ?? "");
      return exec(c, ...(rest as [boolean, string]));
    };
  });
  await page.goto(`#/account/pubs/${PUB}/team`);
  await page.getByTestId(`team-invite-${role}`).tap();
  const code = (await page.getByTestId("invite-code").textContent())!.trim();
  expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  if (role === "staff") {   // Copy code (Michael, 10 Dec: it didn't copy on iPhone Safari): only the code, at once
    await page.getByTestId("invite-copy").tap();
    await expect(page.getByTestId("invite-copy")).toHaveText("Copied ✓");
    expect(await page.evaluate(() => (window as unknown as { copied: string[] }).copied)).toEqual([code]);
  }
  await page.getByTestId("invite-done").tap();
  return code;
}

async function join(page: Page, code: string, name: string) {
  await page.goto("#/account/work");
  await page.getByTestId("join-code").fill(code);
  await page.getByTestId("join-name").fill(name);
  await page.getByTestId("join-adult").check();
  await page.getByTestId("join-submit").tap();
}

test("Me: Work at a pub and Manage my pubs; the owner opens the pub through the cards", async ({ browser }) => {
  const o = await personOnIPhone(browser, "OWNER");
  await o.page.goto("#/account");
  await expect(o.page.getByTestId("me-join-team")).toContainText("Work at a pub? Enter your staff code.");
  await o.page.getByTestId("account-manage-pubs").tap();
  await expect(o.page.getByRole("heading", { level: 1, name: "Manage my pubs" })).toBeVisible();
  await expect(o.page.getByTestId("two-step-suggest")).toBeVisible();   // not required yet: suggested only
  await o.page.getByRole("link", { name: /The Lamplighter \(test\)/ }).tap();
  await expect(o.page.getByRole("heading", { level: 1, name: "The Lamplighter (test)" })).toBeVisible();
  await expect(o.page.getByTestId("owner-to-serve")).toHaveText(/^\d+ pints? to serve$/);
  await expect(o.page.getByText(/Getting paid \(Stripe\)/)).toBeVisible();   // owners only
  await o.context.close();

  const a = await personOnIPhone(browser, "A");   // not on any team
  await a.page.goto("#/account/pubs");
  await expect(a.page.getByTestId("no-pubs")).toHaveText("This account doesn't manage any pubs.");
  await a.page.goto(`#/account/pubs/${PUB}`);
  await expect(a.page.getByText("This account doesn't manage that pub.")).toBeVisible();
  await a.context.close();
});

test("staff: OWNER invites A, A joins with the code and sees only the bar view; a wrong code is refused", async ({ browser }) => {
  const o = await personOnIPhone(browser, "OWNER");
  const code = await invite(o.page, "staff");
  await expect(o.page.getByTestId("team-invite")).toContainText("Staff code, until");

  const a = await personOnIPhone(browser, "A");
  await join(a.page, "ZZZZ-ZZZZ", "Ada (test)");
  await expect(a.page.getByTestId("join-error")).toHaveText("That code isn't valid. Codes work once, for 48 hours");
  await join(a.page, code, "Ada (test)");
  await expect(a.page.getByTestId("join-done")).toContainText("You're on The Lamplighter (test)'s team as staff.");
  await a.page.goto("#/account");
  await expect(a.page.getByTestId("me-join-team")).toContainText("On the team at The Lamplighter (test).");
  await a.page.goto("#/account/work");
  await a.page.getByTestId("work-pub").tap();
  await expect(a.page.getByTestId("staff-to-serve")).toHaveText(/^\d+ pints? to serve$/);
  await expect(a.page.getByText("Scan pints in the iPhone app")).toBeVisible();
  await expect(a.page.getByRole("switch", { name: "Guinness in stock" })).toBeVisible();
  await expect(a.page.getByRole("button", { name: "Save prices" })).toHaveCount(0);   // never prices
  await a.page.goto(`#/account/pubs/${PUB}/team`);
  await expect(a.page.getByText("This account doesn't manage that pub.")).toBeVisible();
  await a.page.goto(`#/account/pubs/${PUB}/report`);
  await expect(a.page.getByText("This account doesn't manage that pub.")).toBeVisible();
  await a.context.close();

  await o.page.reload();
  await expect(o.page.getByTestId("team-member").filter({ hasText: "Ada (test)" })).toContainText("Staff since");
  await o.page.getByText("Team log").tap();
  await expect(o.page.getByText("Ada (test) joined the team").first()).toBeVisible();
  await o.context.close();
});

test("manager: B joins as a manager, manages the pub, sets up two-step, then gets back in with a backup code", async ({ browser }) => {
  const o = await personOnIPhone(browser, "OWNER");
  const code = await invite(o.page, "manager");

  const b = await personOnIPhone(browser, "B");
  await join(b.page, code, "Ben (test)");
  await expect(b.page.getByTestId("join-done")).toContainText("as manager.");
  await b.page.goto("#/account/pubs");
  await b.page.getByRole("link", { name: /The Lamplighter \(test\)/ }).tap();
  await expect(b.page.getByText("You're a manager here")).toBeVisible();
  await expect(b.page.getByText(/Getting paid \(Stripe\)/)).toHaveCount(0);   // payouts: owners only
  await b.page.getByTestId("manage-team").tap();
  await expect(b.page.getByTestId("team-invite-staff")).toBeVisible();
  await expect(b.page.getByTestId("team-invite-manager")).toHaveCount(0);      // only the owner invites managers
  await expect(b.page.getByTestId("team-member").filter({ hasText: "Ben (test) (you)" })).toBeVisible();

  // Two-step: set it up with a real authenticator code
  await b.page.goto("#/account/two-step");
  await b.page.getByTestId("two-step-start").tap();
  const uri = (await b.page.getByRole("link", { name: "Open in an authenticator app" }).getAttribute("href"))!;
  expect(uri).toMatch(/^otpauth:\/\/totp\//);
  await b.page.getByTestId("two-step-code").fill("000000");
  await b.page.getByTestId("two-step-confirm").tap();
  await expect(b.page.getByTestId("two-step-error")).toContainText("That code didn't work");
  await b.page.getByTestId("two-step-code").fill(totpNow(uri));
  await b.page.getByTestId("two-step-confirm").tap();
  await expect(b.page.getByTestId("two-step-backup-codes").locator("li")).toHaveCount(10);   // after "Checking…"
  const codes = (await b.page.getByTestId("two-step-backup-codes").locator("li").allTextContents()).map((c) => c.trim());
  expect(codes[0]).toMatch(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
  await b.page.getByTestId("two-step-finish").tap();
  await expect(b.page.getByTestId("backup-left")).toHaveText("10 backup codes left.");
  await b.context.close();

  // A new sign-in: the gate asks for the code; the phone is "lost", so a backup code
  const again = await personOnIPhone(browser, "B");
  await again.page.goto("#/account/pubs");
  await expect(again.page.getByText("Enter the 6-digit code from your authenticator app")).toBeVisible();
  await expect(again.page.getByRole("link", { name: /The Lamplighter \(test\)/ })).toHaveCount(0);
  await again.page.getByTestId("two-step-switch").tap();
  await again.page.getByTestId("two-step-backup").fill(codes[0]);
  await again.page.getByRole("button", { name: "Use backup code" }).tap();
  await expect(again.page.getByRole("link", { name: /The Lamplighter \(test\)/ })).toBeVisible();
  await expect(again.page.getByTestId("two-step-suggest")).toBeVisible();     // switched off, so suggested again
  await again.context.close();

  await o.page.reload();
  await o.page.getByText("Team log").tap();
  await expect(o.page.getByText("Ben (test) two step reset with backup code").first()).toBeVisible();
  await o.context.close();
});

test("OWNER: the weekly report with CSV, a game added and removed, then both removed from the team", async ({ browser }) => {
  const o = await personOnIPhone(browser, "OWNER");
  await o.page.goto(`#/account/pubs/${PUB}/report`);
  await expect(o.page.getByTestId("report-visitors")).toBeVisible();
  await expect(o.page.getByTestId("report-csv")).toBeInViewport();   // on a phone without scrolling (Michael, 10 Dec)
  const [download] = await Promise.all([o.page.waitForEvent("download"), o.page.getByTestId("report-csv").tap()]);
  expect(download.suggestedFilename()).toMatch(/^Pint Trader The Lamplighter \(test\) week \d{4}-\d{2}-\d{2}\.csv$/);

  await o.page.goto(`#/account/pubs/${PUB}`);
  await o.page.getByTestId("owner-add-match").tap();
  await o.page.getByTestId("match-title").fill("Web test game v Others");
  await o.page.getByTestId("match-save").tap();
  const row = o.page.getByTestId("owner-match-row").filter({ hasText: "Web test game v Others" });
  await expect(row).toContainText("sound on");
  await row.getByRole("button", { name: /^Remove/ }).tap();
  await expect(row).toHaveCount(0);

  await o.page.goto(`#/account/pubs/${PUB}/team`);
  for (const name of ["Ada (test)", "Ben (test)"]) {
    const m = o.page.getByTestId("team-member").filter({ hasText: name });
    await m.getByTestId("team-remove").tap();
    await m.getByTestId("team-remove-confirm").tap();
    await expect(m).toHaveCount(0);
  }
  await o.context.close();

  const a = await personOnIPhone(browser, "A");
  await a.page.goto(`#/account/pubs/${PUB}`);
  await expect(a.page.getByText("This account doesn't manage that pub.")).toBeVisible();   // access ends at once
  await a.context.close();
});
