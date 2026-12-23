import { useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { Card, PageHeader } from "./PageHeader";
import { PubRow } from "./PubRow";
import { Toggle } from "./Toggle";
import { useCity } from "../lib/city";
import { fetchPub, type Pub } from "../lib/pubs";
import { noteTitle } from "../lib/ratings";
import { FEATURES, useUnlocks } from "../lib/unlocks";

// Progression's screens (46a; the app's ComingNextCard, YourLocalsSection, YourTasteRow and FeaturesSettingsView).
// Every line of wording is the server's (unlock_rules); nothing here counts down or nags.

/** One small card: the first feature not ready yet, its soft line and a "Why?". No counts, no progress bar. */
export function ComingNextCard() {
  const u = useUnlocks();
  const [why, setWhy] = useState(false);
  const rule = u.comingNext ? u.rule(u.comingNext) : undefined;
  if (!rule) return null;
  return (
    <section className="card stack-s coming-next" aria-labelledby="coming-next-title" data-testid="coming-next">
      <h2 id="coming-next-title" className="k-label">Coming next</h2>
      <p data-testid="coming-next-line">{rule.next_step}</p>
      <button type="button" className="link small" aria-expanded={why} aria-controls="coming-next-reason"
        onClick={() => setWhy(!why)} data-testid="coming-next-why">{why ? "Hide why" : "Why?"}</button>
      {why && <p id="coming-next-reason" className="muted small" data-testid="coming-next-reason">{rule.why}</p>}
    </section>
  );
}

/** Your locals: pubs you come back to in the app, their prices first (worked out in this browser, never sent) */
export function YourLocals() {
  const u = useUnlocks();
  const { city } = useCity();
  const ids = u.locals.slice(0, 3);
  const pubs = useQueries({
    queries: ids.map((id) => ({ queryKey: ["pub", id], queryFn: () => fetchPub(id), enabled: u.active && u.isOn("your_locals") })),
  });
  if (!u.active || !u.isOn("your_locals")) return null;
  const found = pubs.map((q) => q.data).filter((p): p is Pub => !!p);
  return (
    <section className="card" aria-labelledby="your-locals-title" data-testid="your-locals">
      <h2 id="your-locals-title">Your locals</h2>
      {ids.length === 0 && <p className="muted small">{u.rule("your_locals")?.early_note}</p>}
      {found.length > 0 && <ul className="rows">{found.map((p) => <PubRow key={p.id} pub={p} city={city} at={null} />)}</ul>}
      <p className="muted small">Pubs you come back to in the app. Worked out in this browser, never sent.</p>
    </section>
  );
}

/** Me: Your taste, the tasting notes you pick most (counted on the server from your own ratings) */
export function YourTaste() {
  const u = useUnlocks();
  if (!u.active || !u.isOn("your_taste")) return null;
  const top = u.taste.slice(0, 3).map((t) => noteTitle(t.note).toLowerCase());
  return (
    <section className="card stack-s" aria-labelledby="your-taste-title" data-testid="your-taste">
      <h2 id="your-taste-title" className="k-label">Your taste</h2>
      {top.length > 0 ? <>
        <p className="strong" data-testid="your-taste-line">{top.join(" · ")}</p>
        <p className="muted small">The notes you pick most when you rate. Only you see this.</p>
      </> : <p className="muted small" data-testid="your-taste-line">{u.rule("your_taste")?.early_note}</p>}
    </section>
  );
}

/** Here now, Save my seat and Pint IOUs: once you have a friend, or switched on early */
export function useFriendsExtras() {
  const u = useUnlocks();
  return {
    on: u.isOn("friends_extras"),
    early: u.active && u.mode("friends_extras") === "on" && !u.ready("friends_extras") ? u.rule("friends_extras")?.early_note : undefined,
    next: u.active && !u.isOn("friends_extras") ? u.rule("friends_extras")?.next_step : undefined,
  };
}

/** Me › Settings › Features: every feature, switched on early or off by hand (kept in this browser) */
export function FeaturesPage() {
  const u = useUnlocks();
  return (
    <div className="stack">
      <PageHeader title="Features" back="/account/settings" backLabel="Settings" />
      <Card>
        {FEATURES.map((f) => {
          const rule = u.rule(f);
          if (!rule) return null;
          return (
            <div key={f} className="stack-s feature-row" data-testid={`feature-${f}`}>
              <Toggle label={rule.label} checked={u.isOn(f)} onChange={(on) => u.set(f, on)} />
              <p className="muted small">{u.ready(f) ? "Ready" : rule.next_step}</p>
            </div>
          );
        })}
        <p className="muted small">Turns on by itself when it's ready. Switch it on or off any time.</p>
      </Card>
    </div>
  );
}
