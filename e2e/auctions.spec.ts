import { test, expect } from "@playwright/test";
import { accounts, personOnIPhone, testValue } from "./helpers";

// Practice auctions (35a, on the test project): A auctions a practice Guinness, B bids, A sees it; Pint Credits only.
test("A auctions a practice pint, B bids and leads, A can't bid on their own", async ({ browser }) => {
  const a = await personOnIPhone(browser, "A");
  const b = await personOnIPhone(browser, "B");

  // A needs a practice pint to auction: buy one Guinness on the practice market (opening an account if needed)
  await a.page.goto("#/market/drink/Guinness");
  const join = a.page.getByRole("button", { name: "Start with 100 Pint Credits (PC)" });
  await expect(join.or(a.page.getByRole("button", { name: /^Buy \d+ at best price$/ }))).toBeVisible();
  if (await join.isVisible()) await join.click();
  await a.page.getByRole("button", { name: /^Buy 1 at best price$/ }).click();
  await expect(a.page.getByRole("status")).toHaveText("Bought Guinness at the best price ✓");
  await a.page.goto("#/market/auctions");
  await expect(a.page.getByText("Practice only: Pint Credits, no money, no real pints.")).toBeVisible();
  await expect(a.page.getByTestId("practice-tag").first()).toBeVisible();
  await a.page.getByRole("button", { name: "＋ Auction my practice pints" }).click();
  const sell = a.page.getByRole("region", { name: "Auction practice pints" });
  await expect(sell.getByLabel("Drink")).toBeVisible();
  await sell.getByLabel("Start at (PC)").fill("3.00");
  await sell.getByRole("button", { name: "Start" }).click();
  const mine = a.page.getByTestId("auction").filter({ hasText: "Your auction" }).first();
  await expect(mine).toContainText("PC 3.00");
  await expect(mine.getByRole("button", { name: "Bid" })).toHaveCount(0);

  // B needs Pint Credits: a practice account with 100 PC (test project only)
  testValue(`insert into sim_accounts (user_id, cash) select id, 100 from auth.users where email = :'b'
             on conflict (user_id, city_id) do update set cash = greatest(sim_accounts.cash, 100)`, { b: accounts.B.email });
  await b.page.goto("#/market");
  await b.page.getByTestId("auctions-link").click();
  const theirs = b.page.getByTestId("auction").filter({ hasText: "PC 3.00" }).first();
  await theirs.getByRole("button", { name: "Bid" }).click();
  const bid = b.page.getByRole("region", { name: "Bid" });
  await expect(bid.getByLabel("Your bid (PC)")).toHaveValue("3.00");
  await bid.getByRole("button", { name: "Bid", exact: true }).click();
  await expect(b.page.getByTestId("auction-mine").filter({ hasText: "You're the top bidder" }).first()).toBeVisible();

  await a.page.reload();
  const after = a.page.getByTestId("auction").filter({ hasText: "Your auction" }).first();
  await expect(after).toContainText("1 bid");
  await expect(after.getByRole("button", { name: "Cancel" })).toHaveCount(0); // not after a bid
  await a.context.close();
  await b.context.close();
});
