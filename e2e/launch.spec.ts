import { test, expect } from "@playwright/test";

// Web launch items (Enzula Design Standard §9.3): /llms.txt and schema.org. Pubs add a BarOrPub only when their owner
// is on Pint Trader (src/lib/schema.test.ts checks which).
test("llms.txt is served as plain text and says what the site is", async ({ request, baseURL }) => {
  const res = await request.get(new URL("llms.txt", baseURL).href);
  expect(res.ok()).toBe(true);
  const text = await res.text();
  expect(text.startsWith("# Pint Trader\n")).toBe(true);
  expect(text).toContain("Pint Credits: practice money, worth nothing in real money");
  expect(text).toContain("OpenStreetMap contributors");
});

test("the start page has the Organization for agents and search engines", async ({ page }) => {
  await page.goto("");
  const data = await page.locator('script[type="application/ld+json"]').first().textContent();
  const graph = JSON.parse(data!)["@graph"] as { "@type": string; name: string }[];
  expect(graph.map((x) => x["@type"])).toEqual(["Organization", "WebSite"]);
  expect(graph[0].name).toBe("Pint Trader");
});
