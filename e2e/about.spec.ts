import { test, expect } from "@playwright/test";

// About and data sources (PARITY gap 13, 13 Dec; the app's Me › Settings › About and data sources): OpenStreetMap,
// Overture Maps, the Met Office, Foursquare's credit and change notice, its NOTICE shown whole, and the three licences.
test("About and data sources: from Settings and the footer, every credit and licence, Foursquare's notice whole", async ({ page }) => {
  await page.goto("#/account/settings");
  await page.getByTestId("settings-about").click();
  const about = page.getByTestId("about-screen");
  await expect(page.getByRole("heading", { level: 1, name: "About and data sources" })).toBeVisible();
  await expect(about).toContainText("Pub data © OpenStreetMap contributors, available under the Open Database Licence (ODbL).");
  await expect(about).toContainText("Some Cape Town venues come from Overture Maps Foundation (overturemaps.org) Places data, available under the Community Data License Agreement – Permissive, Version 2.0, including data from Meta, Microsoft and other contributors.");
  await expect(about).toContainText("Weather: Data supplied by the Met Office.");
  await expect(about).toContainText("Copyright 2024 Foursquare Labs, Inc. All rights reserved. Available under the Apache License 2.0.");
  await expect(about).toContainText("Changes: Pint Trader kept only bars, pubs, taverns, taprooms, wine bars and beer gardens in the City of Cape Town");

  const notice = page.getByTestId("about-foursquare-notice");
  await notice.getByText("Foursquare's notice").click();
  await expect(notice).toContainText("Foursquare OS Places Notice");
  await expect(notice).toContainText("preserve attribution to Foursquare, including preserving the full content of this NOTICE.txt file.");
  await expect(notice).toContainText("limitations under the License.");

  for (const [name, href] of [["Open Database Licence (OpenStreetMap)", "https://opendatacommons.org/licenses/odbl/1-0/"],
    ["CDLA Permissive 2.0 (Overture Maps)", "https://cdla.dev/permissive-2-0/"],
    ["Apache License 2.0 (Foursquare)", "https://www.apache.org/licenses/LICENSE-2.0"]]) {
    await expect(about.getByRole("link", { name })).toHaveAttribute("href", href);
  }

  // The footer links here from every page
  await page.goto("#/prices");
  await page.locator("footer").getByRole("link", { name: "About and data sources" }).click();
  await expect(page.getByTestId("about-screen")).toBeVisible();
});
