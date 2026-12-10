import { test, expect, type Page } from "@playwright/test";
import { personOnIPhone } from "./helpers";
// Taps, not clicks, like on an iPhone: WebKit's phone mode sometimes ignores a mouse click on a switch or link (9 Dec).

// Friends and check-ins (session 11), as A and B on their own iPhones. The reset before every run clears both.
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const tag = String(Date.now() % 100000);
const nameA = `web_a${tag}`, nameB = `web_b${tag}`;

/** Every answer from a friends or check-in function, to check none of them carries an account id */
function watchFriends(page: Page): string[] {
  const bodies: string[] = [];
  page.on("response", async (r) => {
    if (/\/rest\/v1\/rpc\/(friends_|check_in|my_check_ins)/.test(r.url())) bodies.push(await r.text().catch(() => ""));
  });
  return bodies;
}

async function setUp(page: Page, username: string) {
  await page.goto("#/friends");
  await expect(page.getByRole("heading", { name: "See which friends are at the pub" })).toBeVisible();
  await page.getByLabel("Choose a username").fill(username);
  const button = page.getByRole("button", { name: "Set up Friends" });
  await expect(button).toBeDisabled(); // 18+ first
  await page.locator("label.toggle", { hasText: "I'm 18 or over" }).tap();
  await button.tap();
  await expect(page.getByRole("link", { name: "📍 Check in at a pub" })).toBeVisible();
}

test("A and B become friends, B checks in, A cheers, privacy and block", async ({ browser }) => {
  const a = await personOnIPhone(browser, "A");
  const b = await personOnIPhone(browser, "B");
  const seenA = watchFriends(a.page), seenB = watchFriends(b.page);

  await setUp(a.page, nameA);
  await setUp(b.page, nameB);

  // A finds B by exact username only
  await a.page.getByRole("link", { name: "＋ Add a friend" }).tap();
  await a.page.getByLabel("Exact username").fill(nameB.slice(0, -1));
  await a.page.getByRole("button", { name: "Find" }).tap();
  await expect(a.page.getByText("No one found with that username.")).toBeVisible();
  await a.page.getByLabel("Exact username").fill(nameB);
  await a.page.getByRole("button", { name: "Find" }).tap();
  await a.page.getByLabel(`Found ${nameB}`).getByRole("button", { name: "Add" }).tap();
  await expect(a.page.getByRole("status")).toHaveText("Request sent.");

  // B accepts
  await b.page.goto("#/friends");
  await b.page.getByRole("button", { name: "Requests (1)" }).tap();
  await b.page.getByRole("listitem", { name: `Request from ${nameA}` }).getByRole("button", { name: "Accept" }).tap();
  await b.page.getByRole("button", { name: "Friends", exact: true }).tap();
  await expect(b.page.getByRole("listitem", { name: nameA })).toBeVisible();

  // B checks in at The Scout's Rest from its pub page, with a note, for friends
  await b.page.goto("#/prices");
  await b.page.getByRole("searchbox", { name: "Search pubs by name" }).fill("Scout");
  await b.page.getByRole("link", { name: /^The Scout's Rest \(test\)/ }).tap();
  await b.page.getByRole("link", { name: "📍 Check in here" }).tap();
  await b.page.getByLabel("Add a note (optional)").fill("In the garden");
  await b.page.getByRole("button", { name: "Check in", exact: true }).tap();
  await expect(b.page.getByRole("heading", { name: "My check-ins" })).toBeVisible();
  await expect(b.page.getByRole("listitem", { name: "My check-in at The Scout's Rest (test)" })).toContainText("here now");

  // A sees B here now, and cheers
  await a.page.goto("#/friends");
  const item = a.page.getByRole("listitem", { name: `${nameB} at The Scout's Rest (test)` });
  await expect(item).toContainText("HERE NOW");
  await expect(item).toContainText("In the garden");
  await item.getByRole("button", { name: /Cheers/ }).tap();
  await expect(item.getByRole("button", { name: /Cheers sent/ })).toBeVisible();

  // B sees who raised a glass
  await b.page.goto("#/friends/check-ins");
  await expect(b.page.getByText(`Cheers from ${nameA}`)).toBeVisible();

  // A shows friends on the Map: B's username at the pub
  await a.page.goto("#/friends/privacy");
  await a.page.locator("label.toggle", { hasText: "Show friends on the Map" }).tap();
  await a.page.goto("#/map");
  await expect(a.page.getByRole("button", { name: `Friends at The Scout's Rest (test): ${nameB}` })).toBeVisible({ timeout: 20_000 });

  // B pauses sharing: A no longer sees the check-in
  await b.page.goto("#/friends/privacy");
  await b.page.locator("label.toggle", { hasText: "Pause sharing" }).tap();
  await expect(b.page.locator("label.toggle", { hasText: "Pause sharing" }).locator("input")).toBeChecked();
  await a.page.goto("#/friends");
  await expect(a.page.getByText("None of your friends are sharing a check-in right now.")).toBeVisible();

  // A's friend code: shown with its QR
  await a.page.goto("#/friends/code");
  await expect(a.page.getByTestId("friend-code")).toHaveText(/^[A-Z0-9]{5}-[A-Z0-9]{5}$/);
  await expect(a.page.getByRole("img", { name: "QR code for your friend code" })).toBeVisible();

  // Privacy page: "Only with my friend code" hides A from a username search
  await a.page.goto("#/friends/privacy");
  await a.page.getByRole("button", { name: "Only with my friend code" }).tap();
  await expect(a.page.getByRole("button", { name: "Only with my friend code" })).toHaveAttribute("aria-pressed", "true");
  const o = await personOnIPhone(browser, "OWNER"); // someone who isn't A's friend
  await setUp(o.page, `web_o${tag}`);
  await o.page.goto("#/friends/add");
  await o.page.getByLabel("Exact username").fill(nameA);
  await o.page.getByRole("button", { name: "Find" }).tap();
  await expect(o.page.getByText("No one found with that username.")).toBeVisible();
  await a.page.getByRole("button", { name: "Anyone with my username" }).tap();
  await expect(a.page.getByRole("button", { name: "Anyone with my username" })).toHaveAttribute("aria-pressed", "true");
  await o.page.getByRole("button", { name: "Find" }).tap();
  await expect(o.page.getByLabel(`Found ${nameA}`)).toBeVisible();
  await o.context.close();

  // B shares again, then checks in somewhere for "Only me": A sees the first check-in but never the second
  await b.page.goto("#/friends/privacy");
  await b.page.locator("label.toggle", { hasText: "Pause sharing" }).tap();
  await expect(b.page.locator("label.toggle", { hasText: "Pause sharing" }).locator("input")).not.toBeChecked();
  await b.page.goto("#/friends/check-in");
  await b.page.getByLabel("Search pubs").fill("Old Bell");
  await b.page.getByRole("link", { name: /The Old Bell \(test\)/ }).tap();
  await b.page.getByRole("button", { name: "🔒 Only me" }).tap();
  await b.page.getByRole("button", { name: "Check in", exact: true }).tap();
  await expect(b.page.getByRole("listitem", { name: "My check-in at The Old Bell (test)" })).toContainText("Only me");
  await a.page.goto("#/friends");
  await a.page.getByRole("button", { name: "Recent" }).tap();
  await expect(a.page.getByRole("listitem", { name: `${nameB} at The Scout's Rest (test)` })).toBeVisible();
  await expect(a.page.getByRole("listitem", { name: `${nameB} at The Old Bell (test)` })).toHaveCount(0);

  // A blocks B: they stop being friends, and B isn't told
  await a.page.goto("#/friends");
  await a.page.getByRole("button", { name: "Friends", exact: true }).tap();
  await a.page.getByRole("listitem", { name: nameB }).getByRole("button", { name: "Block" }).tap();
  await expect(a.page.getByRole("alertdialog", { name: `Block ${nameB}?` })).toBeVisible();
  await a.page.getByRole("alertdialog").getByRole("button", { name: "Block" }).tap();
  await expect(a.page.getByText("No friends yet.")).toBeVisible();
  await b.page.goto("#/friends");
  await b.page.getByRole("button", { name: "Friends", exact: true }).tap();
  await expect(b.page.getByText("No friends yet.")).toBeVisible();

  // B deletes all their check-ins, then leaves Friends (username, friends, requests, check-ins and cheers go)
  await b.page.goto("#/friends/privacy");
  await b.page.getByRole("button", { name: "Delete all my check-ins" }).tap();
  await b.page.getByRole("alertdialog", { name: "Delete all your check-ins?" }).getByRole("button", { name: "Delete all" }).tap();
  await expect(b.page.getByRole("status")).toHaveText("All your check-ins are deleted.");
  await b.page.goto("#/friends/check-ins");
  await expect(b.page.getByText("No check-ins yet.")).toBeVisible();
  await b.page.goto("#/friends/privacy");
  await b.page.getByRole("button", { name: "Leave Friends" }).tap();
  await b.page.getByRole("alertdialog", { name: "Leave Friends?" }).getByRole("button", { name: "Leave and delete everything" }).tap();
  await expect(b.page.getByRole("heading", { name: "Me", exact: true })).toBeAttached();   // KMe: your name shows; "Me" is for screen readers
  await b.page.goto("#/friends");
  await expect(b.page.getByRole("heading", { name: "See which friends are at the pub" })).toBeVisible();

  // No account ids in anything the friends functions sent
  expect(seenA.length + seenB.length).toBeGreaterThan(10);
  for (const body of [...seenA, ...seenB]) expect(body).not.toMatch(UUID);
  await a.context.close();
  await b.context.close();
});

test("signed out, Friends asks you to sign in", async ({ page }) => {
  await page.goto("#/friends");
  await expect(page.getByRole("heading", { name: "Sign up to use Friends" })).toBeVisible();
});

test("A adds OWNER by scanning OWNER's friend QR (a photo of it here), read on the device", async ({ browser }) => {
  const a = await personOnIPhone(browser, "A");
  const o = await personOnIPhone(browser, "OWNER");
  for (const [p, name] of [[a.page, `web_qa${tag}`], [o.page, `web_qo${tag}`]] as const) {
    await p.goto("#/friends");
    if (await p.getByLabel("Choose a username").isVisible().catch(() => false)) await setUp(p, name);
  }
  await o.page.goto("#/friends/code");
  const qr = await o.page.locator(".qr-frame").screenshot();

  const sent: string[] = [];
  a.page.on("request", (r) => sent.push(r.postData() ?? ""));
  await a.page.goto("#/friends/add");
  await expect(a.page.getByRole("button", { name: "📷 Scan their QR code" })).toBeVisible();
  await a.page.getByLabel("Photo of a friend code").setInputFiles({ name: "code.png", mimeType: "image/png", buffer: qr });
  await expect(a.page.getByRole("status").first()).toHaveText(/^(Request sent\.|You're now friends\.|You're already friends\.|You've already sent a request\.)$/);
  expect(sent.every((s) => s.length < 2000)).toBe(true); // only the code went to the server, never the picture

  // A photo that isn't a friend code says so
  await a.page.getByLabel("Photo of a friend code").setInputFiles({ name: "other.png", mimeType: "image/png", buffer: Buffer.from("not an image") });
  await expect(a.page.getByText(/Couldn't read that photo|No Pint Trader friend code found/)).toBeVisible();
  await a.context.close();
  await o.context.close();
});
