import { useMemo, useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { money, useCity } from "../lib/city";
import { keywords, runRelaxed, understand, type SearchQuery } from "../lib/forYou";
import { useFeatureList } from "../lib/pubHooks";
import { fetchPubsIn, metres } from "../lib/pubs";
import { useMatchInputs, useMyLocation } from "../lib/pubHooks";
import { LIVE_SQL } from "../config";
import { PageHeader } from "../components/PageHeader";
import { PubRow } from "../components/PubRow";
import { AssistantIfAvailable } from "../components/AiCore";

// Ask in plain English (the app's AISearchView). Signed in: only the words typed go to Pint Trader's AI (parse-search,
// Claude), never the location or your taste. Otherwise the words are understood here, in this browser.
// The search then runs over the pubs already loaded, in this browser.
/** The Ask page (#/home/ask): the same panel as the floating Ask bubble's sheet */
export function AskPage() {
  return (
    <div className="stack">
      <PageHeader title="Ask" back="/home" backLabel="Home" />
      <AskPanel />
    </div>
  );
}

export function AskPanel({ autoFocus = false }: { autoFocus?: boolean }) {
  const { session } = useAuth();
  const { city } = useCity();
  const me = useMyLocation();
  const [text, setText] = useState("");
  const [query, setQuery] = useState<{ q: SearchQuery; byAi: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const centre = me.at ?? { lat: city.centre_lat, lng: city.centre_lng };
  const box = { minLat: centre.lat - 0.02, maxLat: centre.lat + 0.02, minLng: centre.lng - 0.03, maxLng: centre.lng + 0.03 };
  const loaded = useQuery({ queryKey: ["pubs-in", box], queryFn: () => fetchPubsIn(box) });
  const pubs = useMemo(() => (loaded.data ?? []).filter((p) => !me.at || metres(me.at.lat, me.at.lng, p.latitude, p.longitude) < 2500), [loaded.data, me.at]);
  const inputs = useMatchInputs(pubs, city);
  const useAi = !!session && LIVE_SQL.aiSearch;
  const { data: featureList = [] } = useFeatureList();
  const label = (k: string) => featureList.find((f) => f.key === k)?.label.toLowerCase() ?? k.replace(/_/g, " ");
  const run = query ? runRelaxed(query.q, pubs, me.at, inputs.features, city, (id) => inputs.pins[id]?.pub_score ?? 0, label, (v) => money(v, city)) : null;
  const results = run?.pubs ?? [];

  async function ask() {
    const words = text.trim();
    if (!words) return;
    setBusy(true); setMessage(null);
    try {
      setQuery(useAi ? { q: await understand(words, city.id), byAi: true } : { q: keywords(words), byAi: false });
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Couldn't understand that.");
      setQuery({ q: keywords(words), byAi: false });
    } finally { setBusy(false); }
  }

  return (
    <div className="stack">
      <AssistantIfAvailable />{/* AI core: the assistant (signed in only); search below works as before */}
      <form className="card stack-s" onSubmit={(e) => { e.preventDefault(); ask(); }}>
        <input type="search" aria-label="Ask in plain English" autoFocus={autoFocus} placeholder="e.g. cheap stout with a beer garden in Clapham" value={text} onChange={(e) => setText(e.target.value)} maxLength={200} />
        <button className="primary" disabled={busy || !text.trim()}>{busy ? "Thinking…" : "Search"}</button>
        <p className="muted tiny">{useAi
          ? "Only the words you type go to Pint Trader's AI (signed in, never your location)."
          : "Understood in this browser: nothing you type is sent anywhere."}</p>
        {!me.at && <button type="button" className="link small" onClick={me.ask}>📍 Search near me</button>}
      </form>
      {message && <p className="notice small" role="status">{message}</p>}
      {query && (
        <section className="card" aria-label="Results">
          <p className="small"><strong>{query.q.summary}</strong></p>
          {run && run.relaxed.length > 0 && (
            <p className="notice small" data-testid="relaxed">Nothing matched everything, so I left out: {run.relaxed.join(", ")}.</p>
          )}
          {results.length === 0 ? <p className="muted">No pubs loaded match that. Try fewer words, or <Link to="/map">move the map</Link>.</p>
            : <ul className="rows">{results.map((p) => <PubRow key={p.id} pub={p} city={city} at={me.at} />)}</ul>}
          <p className="muted tiny" data-testid="understood-by">{query.byAi ? "Understood by Pint Trader's AI (Claude)." : "Understood in this browser."}</p>
        </section>
      )}
    </div>
  );
}
