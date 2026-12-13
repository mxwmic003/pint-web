import { Card, PageHeader } from "../components/PageHeader";

// About and data sources (PARITY gap 13, 13 Dec; the app's AboutView.swift, Me › Settings › About and data sources):
// who the pub and venue data comes from, and the licences that require it. Keep in step with ATTRIBUTION.md in
// pint-scraper and the app.

export const DATA_SOURCES = {
  osm: "Pub data © OpenStreetMap contributors, available under the Open Database Licence (ODbL).",
  overture: "Some Cape Town venues come from Overture Maps Foundation (overturemaps.org) Places data, available under the "
    + "Community Data License Agreement – Permissive, Version 2.0, including data from Meta, Microsoft and other contributors.",
  metOffice: "Weather: Data supplied by the Met Office.",
  prices: "Prices come from drinkers, pubs and pubs' own websites.",
  foursquare: "Some Cape Town venues in Overture's data come from Foursquare Open Source Places: Copyright 2024 Foursquare "
    + "Labs, Inc. All rights reserved. Available under the Apache License 2.0.",
  foursquareChanges: "Changes: Pint Trader kept only bars, pubs, taverns, taprooms, wine bars and beer gardens in the City "
    + "of Cape Town, removed venues we already list, and reformatted names, addresses and areas (13 December 2026). "
    + "Foursquare data was transformed to the Overture schema by Overture Maps Foundation.",
};

/** Foursquare's NOTICE, whole (Apache 2.0 asks for its full content to be kept), as published at
 *  opensource.foursquare.com/places-notice-txt (read 13 Dec 2026; pint-scraper licences/FOURSQUARE-NOTICE.txt) */
export const FOURSQUARE_NOTICE = `Foursquare OS Places Notice
© 2026 Foursquare Labs, Inc. All rights reserved.
The Foursquare OS Places dataset (the "Data") is licensed under the Apache License, Version 2.0 (the "License"). You may not use, modify, or distribute the Data except in compliance with the License.
As set forth more fully in the License, if you use, modify, or distribute the Data, you must:
– provide recipients with a copy of the License.
– if applicable, include prominent notices to the extent you've changed the Data.
– preserve attribution to Foursquare, including preserving the full content of this NOTICE.txt file.
To ensure appropriate attribution to Foursquare, we recommend the following:
– if using/distributing the Data in flat file form as-is or after making changes/modifications: include this NOTICE.txt file, which may be modified to include an additional notice of your changes/modifications, if any.
– if using/distributing the Data in API form as-is or after making changes/modifications: include a copy of the content from this NOTICE.txt file prominently in your developer documentation for such API, which may be modified to include an additional notice of your changes/modifications, if any.
You may obtain a copy of the License at: http://www.apache.org/licenses/LICENSE-2.0
Unless required by applicable law or agreed to in writing, the Data distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.`;

const LICENCES = [
  ["Open Database Licence (OpenStreetMap)", "https://opendatacommons.org/licenses/odbl/1-0/"],
  ["CDLA Permissive 2.0 (Overture Maps)", "https://cdla.dev/permissive-2-0/"],
  ["Apache License 2.0 (Foursquare)", "https://www.apache.org/licenses/LICENSE-2.0"],
] as const;

export function AboutPage() {
  return (
    <div className="stack" data-testid="about-screen">
      <PageHeader title="About and data sources" back="/account/settings" backLabel="Settings" />
      <Card title="Where the data comes from">
        <p>{DATA_SOURCES.osm}</p>
        <p>{DATA_SOURCES.overture}</p>
        <p>{DATA_SOURCES.metOffice}</p>
        <p>{DATA_SOURCES.prices}</p>
      </Card>
      <Card title="Foursquare">
        <p>{DATA_SOURCES.foursquare}</p>
        <p>{DATA_SOURCES.foursquareChanges}</p>
        <details data-testid="about-foursquare-notice">
          <summary>Foursquare's notice</summary>
          <pre className="about-notice small">{FOURSQUARE_NOTICE}</pre>
        </details>
      </Card>
      <Card title="Licences">
        <ul className="plain-list">
          {LICENCES.map(([name, url]) => (
            <li key={url}><a href={url} target="_blank" rel="noreferrer">📄 {name}</a></li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
