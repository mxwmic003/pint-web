import { useMemo, useState } from "react";
import { Link } from "react-router";
import { money, type City } from "../lib/city";
import { loadTaste, picks, saveTaste } from "../lib/forYou";
import { tellNotForMe, useTasteProfile } from "../lib/aiCore";
import { useFeatureList, useMatchInputs } from "../lib/pubHooks";
import type { Pub } from "../lib/pubs";

/** Home > For you: up to 3 picks worked out in this browser from what you like, with "Why this?" and "Not for me" */
export function ForYou({ pubs, at, city }: { pubs: Pub[]; at: { lat: number; lng: number } | null; city: City }) {
  const [taste, setTaste] = useState(loadTaste);
  const [why, setWhy] = useState<number | null>(null);
  const inputs = useMatchInputs(pubs, city);
  const { data: list = [] } = useFeatureList();
  const labels = useMemo(() => Object.fromEntries(list.map((f) => [f.key, f.label])), [list]);
  const chosen = picks(pubs, at, taste, inputs.features, labels, city);
  const learning = useTasteProfile().data?.learning;
  const hide = (id: number) => {
    const t = { ...taste, hiddenPubs: [...taste.hiddenPubs, id] }; saveTaste(t); setTaste(t);
    if (learning) tellNotForMe(id).catch(() => { /* the browser still hides it */ });   // with learning on (47c), the server too
  };

  return (
    <section className="card" aria-label="Picks for you">
      <h2>Picks for you</h2>
      <ul className="rows">
        {chosen.map(({ pub, reasons }) => (
          <li key={pub.id} data-testid="for-you-pick" className="stack-s">
            <Link className="link-row" to={`/prices/pub/${pub.id}`}>
              <strong className="block">{pub.name}</strong>
              {pub.drinks[0] && <span className="muted small">{pub.drinks[0].name} {money(pub.drinks[0].price, city)}</span>}
            </Link>
            {why === pub.id && <p className="small accent" data-testid="why-this">{reasons.join(" · ")}</p>}
            <div className="button-row start">
              <button className="link small" onClick={() => setWhy(why === pub.id ? null : pub.id)}>{why === pub.id ? "Hide why" : "Why this?"}</button>
              <button className="link small" onClick={() => hide(pub.id)}>Not for me</button>
            </div>
          </li>
        ))}
      </ul>
      <p className="muted small">{chosen.length === 0
        ? "Open a few pubs, or set Your preferences in Me, and picks will appear here."
        : "Picked in this browser from what you like. Nothing about your taste is sent anywhere."}</p>
    </section>
  );
}
