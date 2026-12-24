import { test, expect, type Locator } from "@playwright/test";
import { openForYou } from "./helpers";

// Home's cards, now in For you over the map (new navigation, 23 Dec), in the app's order (KHome, gap 9 in PARITY.md): For you, the pub you're near, the cheapest pint, the two tiles
// (Friends here now; Sun's out or Beer gardens), the practice portfolio, picks, Best rated, Pint Stats, the Pint Index.

const before = async (a: Locator, b: Locator) =>
  a.evaluate((x, y) => !!(x.compareDocumentPosition(y as Node) & Node.DOCUMENT_POSITION_FOLLOWING), await b.elementHandle());

test("Home: the app's tiles and card order", async ({ page }) => {
  const panel = await openForYou(page);
  const friends = panel.getByTestId("home-friends-here");
  await expect(friends).toContainText("Friends here now");
  await expect(friends).toContainText("sign in to see");          // signed out
  const gardens = panel.getByTestId("home-gardens");
  await expect(gardens).toContainText(/^(Sun's out|Beer gardens)\d+gardens near you$/);

  const order = [panel.getByTestId("home-cheapest"), friends, gardens,
    panel.getByTestId("home-portfolio"), panel.getByRole("link", { name: /Best rated/ }), panel.getByRole("link", { name: /Pint Stats/ }),
    panel.getByText(/^PINT INDEX · /)];
  for (const l of order) await expect(l).toBeVisible();
  for (let i = 0; i + 1 < order.length; i++) expect(await before(order[i], order[i + 1]), `card ${i} before card ${i + 1}`).toBe(true);
});
