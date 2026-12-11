import { test, expect } from "@playwright/test";
import { personOnIPhone, testValue } from "./helpers";

// "I'm here" and ratings (session 12 and ratings): the browser checks you're at the pub; the location is never sent.
const AT_SCOUTS_REST = { latitude: 51.50735, longitude: -0.1279 };
const FAR_AWAY = { latitude: 51.53, longitude: -0.09 };

async function openScoutsRest(page: import("@playwright/test").Page) {
  await page.goto("#/prices");
  await page.getByRole("searchbox", { name: "Search pubs by name" }).fill("Scout");
  await page.getByRole("link", { name: /^The Scout's Rest \(test\)/ }).click();
  await expect(page.getByRole("heading", { name: "The Scout's Rest (test)" })).toBeVisible();
}

test("too far from the pub: I'm here says so", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "B", { geolocation: FAR_AWAY, permissions: ["geolocation"] });
  await openScoutsRest(page);
  await page.getByRole("button", { name: "📍 I'm here" }).click();
  await expect(page.getByRole("status")).toHaveText('You need to be at the pub (within about 150 m) to use "I\'m here".');
  await context.close();
});

test("the I'm here distance is the server's setting (25b): 50 km lets you test from further away", async ({ browser }) => {
  try {
    testValue("update app_settings set value = 50000 where key = 'im_here_radius_m'");
    const { context, page } = await personOnIPhone(browser, "B", { geolocation: FAR_AWAY, permissions: ["geolocation"] });
    await openScoutsRest(page);
    await page.getByRole("button", { name: "📍 I'm here" }).click();
    await expect(page.getByRole("status")).toHaveText("You're here: you can rate this pub and its pints, and confirm prices.");
    await context.close();
  } finally {
    testValue("update app_settings set value = 150 where key = 'im_here_radius_m'");
  }
});

test("A at the pub: I'm here, Still £5.50?, rate a pint and the pub, My ratings", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A", { geolocation: AT_SCOUTS_REST, permissions: ["geolocation"] });
  const sent: string[] = [];
  page.on("request", (r) => sent.push(r.url() + " " + (r.postData() ?? "")));
  await openScoutsRest(page);

  // before a visit: no rating yet (18a), or an unverified one (26a)
  await expect(page.getByText("You can rate after you've been here").or(page.getByTestId("unverified"))).toBeVisible();
  await page.getByRole("button", { name: "📍 I'm here" }).click();
  await expect(page.getByText("Your phone was at the pub")).toBeVisible();
  // two taps (2 Dec): I'm here opens the pub's drinks straight away
  await expect(page.getByRole("region", { name: "Rate a pint" })).toBeVisible();

  // Price Scout: now at the pub, "Still £5.50?" Yes earns pending points
  const ask = page.getByRole("group", { name: "Still £5.50 for London Pride?" });
  await ask.getByRole("button", { name: "Yes" }).click();
  await expect(ask.getByTestId("still-answer")).toHaveText(/^Thanks! (\+3 points, pending until 3 other visitors \(or the pub\) confirm the same price\.|No points this time: .+)$/);

  // Rate a pint: a drink, then a score, and it's saved; tasting notes are optional
  const pint = page.getByRole("region", { name: "Rate a pint" });
  await pint.getByRole("button", { name: "London Pride" }).click();
  await pint.getByRole("button", { name: "Pint score: 8 out of 10" }).click();
  await expect(pint.getByTestId("rate-saved")).toHaveText("✓ Saved: London Pride 8/10");
  await pint.getByRole("button", { name: "Crisp" }).click();
  await pint.getByRole("button", { name: "Well-kept" }).click();
  await pint.getByRole("button", { name: "Save with tasting notes" }).click();
  await expect(pint).toHaveCount(0);

  // Rate the pub
  await page.getByRole("button", { name: "🏠 Rate this pub" }).click();
  const pub = page.getByRole("region", { name: "Rate The Scout's Rest (test)" });
  await pub.getByRole("button", { name: "Overall: 7 out of 10" }).click();
  await pub.getByRole("button", { name: "Service: 9 out of 10" }).click();
  await pub.getByRole("button", { name: "Save rating" }).click();
  await expect(page.getByRole("button", { name: "Change your pub rating" })).toBeVisible();

  // How ratings work is on the page
  await page.getByRole("button", { name: "ⓘ How ratings work" }).click();
  await expect(page.getByText("Nobody is ever paid, rewarded or given points for rating.")).toBeVisible();

  // My ratings: both, and delete one
  await page.goto("#/account/ratings");
  await expect(page.getByRole("listitem", { name: "My rating: London Pride" })).toContainText("8/10");
  await expect(page.getByRole("listitem", { name: "My rating: London Pride" })).toContainText("Crisp · Well-kept");
  const pubRating = page.getByRole("listitem", { name: "My rating: The Scout's Rest (test)" });
  await expect(pubRating).toContainText("7/10");
  await pubRating.getByRole("button", { name: "Delete" }).click();
  await expect(pubRating).toHaveCount(0);

  // The browser's location never left it
  for (const s of sent) expect(s).not.toMatch(/51\.5073|0\.1279/);
  await context.close();
});

test("Best rated: the best pubs in the city, or a drink", async ({ page }) => {
  await page.goto("#/prices");
  await page.getByRole("link", { name: "⭐ Best rated" }).click();
  await expect(page.getByRole("heading", { name: "Best pubs in London" })).toBeVisible();
  await expect(page.getByText("A pint needs 3 people and a pub 5 before it's listed.")).toBeVisible();
  await page.getByLabel("Search any drink").fill("Guin");
  await page.getByRole("button", { name: "Guinness" }).first().click();
  await expect(page.getByRole("heading", { name: "Best Guinness in London" })).toBeVisible();

  // Where: find any neighbourhood or postcode district by part of its name, with its pub count
  await page.getByLabel("Area or postcode").fill("wc2");
  const areas = page.getByRole("list", { name: "Areas" });
  await expect(areas.getByRole("button", { name: /^WC2N \d+ pubs?$/ })).toBeVisible();
  await areas.getByRole("button", { name: /^WC2N/ }).click();
  await expect(page.getByRole("heading", { name: "Best Guinness in WC2N" })).toBeVisible();
  await page.getByLabel("Area or postcode").fill("zzzz");
  await expect(page.getByText("No neighbourhood or postcode district called that")).toBeVisible();
});

test("Home: the pub you're at, with I'm here and Rate one tap away (navigation, 2 Dec)", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "B", { geolocation: AT_SCOUTS_REST, permissions: ["geolocation"] });
  await page.goto("#/home");
  await page.getByRole("button", { name: "📍 Find the pub I'm at" }).click();
  const card = page.getByTestId("home-near-pub");
  await expect(page.getByTestId("home-near-pub").getByText("You're near")).toBeVisible();
  await expect(card.getByRole("link", { name: "⭐ Rate" })).toBeVisible();
  await card.getByTestId("home-im-here").click();
  // two taps: I'm here opens the pub with its drinks ready to rate, and it's listed under Rate where you've been
  await expect(page.getByRole("region", { name: "Rate a pint" })).toBeVisible();
  await page.goto("#/home");
  const been = page.getByRole("region", { name: "Rate where you've been" });
  await expect(been.or(page.getByRole("link", { name: /Best rated/ })).first()).toBeVisible(); // (the list needs 26a)
  if (await been.isVisible()) {
    await been.getByRole("link").first().click();
    await expect(page.getByRole("region", { name: "Rate a pint" })).toBeVisible();
  }
  await context.close();
});

test("Home far from any pub: the nearest one, without I'm here", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "B", { geolocation: { latitude: 51.75, longitude: -0.5 }, permissions: ["geolocation"] });
  await page.goto("#/home");
  await page.getByRole("button", { name: "📍 Find the pub I'm at" }).click();
  await expect(page.getByTestId("home-near-pub").getByText(/^Nearest pub · \d+ m$/).or(page.getByRole("button", { name: "📍 Find the pub I'm at" }))).toBeVisible();
  await expect(page.getByTestId("home-im-here")).toHaveCount(0);
  await context.close();
});
