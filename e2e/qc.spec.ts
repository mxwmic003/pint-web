import { test, expect } from "@playwright/test";
import { accounts, personOnIPhone, testValue } from "./helpers";
import { testKey, testUrl } from "./env";

// The data QC hub (25a), as test account OWNER (the test admin): flags planted here show up in one queue; one tap
// approves, fixes or rejects them, and the change really happens. A drinker (B) reports a pub; drinkers (A) can't see
// the hub or call its functions. Everything planted is removed afterwards.
const pubId = (name: string) => testValue("select id from pubs where name = :'n'", { n: name });

function plant() {
  const kettle = pubId("The Copper Kettle (test)"), ferry = pubId("The Ferryman (test)"), scout = pubId("The Scout's Rest (test)");
  // a 40% jump: Camden Hells at The Copper Kettle went 4.50 -> 6.30
  testValue(`insert into price_history (drink_id, pub_id, drink_name, price, recorded_at)
     select id, pub_id, name, 4.50, now() - interval '3 days' from drinks where pub_id = :'p' and name = 'Camden Hells';
     insert into price_history (drink_id, pub_id, drink_name, price, recorded_at)
     select id, pub_id, name, price, now() - interval '1 hour' from drinks where pub_id = :'p' and name = 'Camden Hells';`, { p: kettle });
  // an outlier: Peroni £5 at two WC2N pubs, £9.50 at the third
  testValue(`insert into drinks (pub_id, name, type, price, source, price_checked_at) values
     (:'k', 'Peroni', 'Lager', 5.00, 'manual', now()), (:'f', 'Peroni', 'Lager', 5.00, 'manual', now()),
     (:'s', 'Peroni', 'Lager', 9.50, 'manual', now()) on conflict (pub_id, name) do update set price = excluded.price`, { k: kettle, f: ferry, s: scout });
  // a reported news comment (B wrote it, A reported it)
  testValue(`with c as (insert into news_comments (event_id, user_id, display_name, body)
       select e.id, u.id, 'Web QC test', 'Web QC test comment' from sim_events e, auth.users u
        where e.headline like 'Web test:%' and u.email = :'b' limit 1 returning id)
     insert into news_reports (comment_id, user_id) select c.id, u.id from c, auth.users u where u.email = :'a'`,
    { a: accounts.A.email, b: accounts.B.email });
}
function cleanUp() {
  testValue(`delete from drinks where name = 'Peroni' and pub_id in (select id from pubs where name like '% (test)');
    delete from price_history where drink_name = 'Camden Hells' and pub_id = (select id from pubs where name = 'The Copper Kettle (test)')
       and recorded_at > now() - interval '4 days';
    update drinks set price = 6.30 where name = 'Camden Hells' and pub_id = (select id from pubs where name = 'The Copper Kettle (test)');
    delete from news_comments where body = 'Web QC test comment';
    update pubs set removed_at = null, removed_reason = null where name like '% (test)' and removed_at is not null;`);
}

test("the QC hub: one queue, one-tap decisions that really happen, the scorecard", async ({ browser }) => {
  plant();
  try {
    // B reports The Ferryman closed, from its pub page
    const b = await personOnIPhone(browser, "B");
    await b.page.goto(`#/prices/pub/${pubId("The Ferryman (test)")}`);
    await b.page.getByRole("button", { name: "Report a problem with this pub" }).click();
    const form = b.page.getByRole("region", { name: "Report a problem with this pub" });
    await form.getByLabel("What's wrong?").selectOption("closed");
    await form.getByLabel("Anything to add? (optional)").fill("Boarded up");
    await form.getByRole("button", { name: "Send" }).click();
    await expect(form.getByRole("status")).toHaveText("Thanks: we'll check it.");

    const o = await personOnIPhone(browser, "OWNER");
    const page = o.page;
    await page.goto("#/account");
    await expect(page.getByRole("link", { name: /Data QC/ })).toHaveCount(0);   // not on the public site, even for admins
    await page.goto("#/admin");                                                   // only by its address
    await expect(page.getByRole("heading", { name: "Data QC" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Weekly scorecard" }).getByLabel(/^Coverage: \d+%$/)).toBeVisible();
    const queue = page.getByRole("region", { name: "Review queue" });

    // the price jump: fix it to £6.10
    const jump = queue.getByRole("listitem", { name: "Price jumps: Camden Hells: 4.50 → 6.30" });
    await expect(jump).toBeVisible();
    await jump.getByRole("button", { name: "Correct it" }).click();
    await jump.getByLabel("Right price").fill("6.10");
    await jump.getByRole("button", { name: "Save" }).click();
    await expect(jump).toHaveCount(0);
    expect(testValue("select price from drinks where name = 'Camden Hells' and pub_id = :'p'", { p: pubId("The Copper Kettle (test)") })).toBe("6.10");

    // the outlier: remove the price
    const outlier = queue.getByRole("listitem", { name: "Far from the area median: Peroni: 9.50" });
    await expect(outlier).toContainText("90% above the WC2N median");
    await outlier.getByRole("button", { name: "Remove price" }).click();
    await expect(outlier).toHaveCount(0);
    expect(testValue("select count(*) from drinks where name = 'Peroni' and pub_id = :'p'", { p: pubId("The Scout's Rest (test)") })).toBe("0");

    // the reported comment: hide it
    const comment = queue.getByRole("listitem", { name: /Reported comments: Web QC test: “Web QC test comment”/ });
    await comment.getByRole("button", { name: "Hide comment" }).click();
    await expect(comment).toHaveCount(0);
    expect(testValue("select hidden from news_comments where body = 'Web QC test comment'")).toBe("t");

    // B's pub report: confirm, and the pub disappears for everyone
    const report = queue.getByRole("listitem", { name: "Pub reports: Reported closed for good" });
    await expect(report).toContainText("1 report: Boarded up");
    await report.getByRole("button", { name: "Confirm: hide the pub" }).click();
    await expect(report).toHaveCount(0);
    await b.page.goto("#/prices");
    await b.page.getByRole("searchbox", { name: "Search pubs by name" }).fill("Ferryman");
    await expect(b.page.getByText('No pubs called "Ferryman" in London.')).toBeVisible();

    // every decision is recorded, with who made it
    expect(testValue("select count(*) from qc_reviews where decided_by = (select id from auth.users where email = :'o') and decided_at > now() - interval '10 minutes'",
      { o: accounts.OWNER.email })).toBe("4");
    await expect(page.getByRole("region", { name: "Weekly scorecard" }).getByRole("table")).toBeVisible();
    await o.context.close();
    await b.context.close();
  } finally {
    cleanUp();
  }
});

test("drinkers can't see the hub or use its functions", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  const loaded: string[] = [];
  page.on("request", (r) => loaded.push(r.url()));
  await page.goto("#/account");
  await expect(page.getByRole("heading", { name: "Signed in as" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Data QC/ })).toHaveCount(0);
  await page.goto("#/admin");
  await expect(page.getByRole("heading", { name: "Admins only" })).toBeVisible();
  expect(loaded.filter((u) => /AdminPage/.test(u))).toEqual([]);   // the hub's code is never downloaded for a drinker
  const answers = await page.evaluate(async ([url, key]) => {
    const raw = Object.keys(localStorage).find((k) => k.includes("auth-token"));
    const token = JSON.parse(localStorage.getItem(raw!)!).access_token;
    const call = (fn: string, body: object) => fetch(`${url}/rest/v1/rpc/${fn}`, { method: "POST", body: JSON.stringify(body),
      headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }).then(async (r) => `${r.status} ${await r.text()}`);
    return [await call("qc_queue", {}), await call("qc_counts", {}), await call("qc_scorecard", {}),
      await call("qc_decide", { p_kind: "comment", p_ref_id: "comment:1", p_decision: "reject" }), await call("is_admin", {}),
      await call("qc_items", {})];
  }, [testUrl, testKey]);
  for (const a of answers.slice(0, 4)) expect(a).toMatch(/^4\d\d .*Admins only/);
  expect(answers[4]).toBe("200 false");
  expect(answers[5]).toMatch(/^4\d\d /); // not callable at all
  await context.close();
});

test("automatic checks (36a): an entry check's finding in the queue, decided in one tap, and the health card", async ({ browser }) => {
  const night = pubId("The Night Owl (test)");
  const before = testValue("select coalesce(opening_schedule::text, '') from pubs where id = :'p'", { p: night });
  try {
    // impossible hours: the entry check flags them the moment they're saved
    testValue(`update pubs set opening_schedule = '{"mo": [["23:00", "11:00"]]}' where id = :'p'`, { p: night });
    testValue("select qc_nightly_sweep(false)");   // so the health card has a sweep to show
    const { context, page } = await personOnIPhone(browser, "OWNER");
    await page.goto("#/admin");
    const card = page.getByRole("region", { name: "Automatic checks" });
    await expect(card.getByTestId("qc-health")).toHaveCount(9);
    await expect(card.getByTestId("qc-health").filter({ hasText: "Nightly sweep ran" })).toContainText("OK");
    const queue = page.getByRole("region", { name: "Review queue" });
    await queue.getByRole("button", { name: /^Opening hours \(\d+\)$/ }).click();
    const item = queue.getByRole("listitem", { name: /^Opening hours: Closes before it opens on Monday/ }).filter({ hasText: "The Night Owl (test)" });
    await item.getByRole("button", { name: "Hours are right" }).click();
    await expect(item).toHaveCount(0);
    expect(testValue("select status from qc_flags where kind = 'hours_check' and pub_id = :'p' order by id desc limit 1", { p: night })).toBe("decided");
    await context.close();
  } finally {
    testValue(`update pubs set opening_schedule = nullif(:'s', '')::jsonb where id = :'p';
               delete from qc_flags where pub_id = :'p' and kind = 'hours_check';
               delete from qc_reviews where kind = 'hours_check';`, { p: night, s: before });
  }
});
