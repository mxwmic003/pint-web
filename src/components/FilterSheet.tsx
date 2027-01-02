import { useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useStored } from "../lib/stored";
import { PIN_FILL_KEY, type PinFill } from "../lib/pinFill";
import { FEATURE_GROUPS, type FeatureInfo, type RatingPin } from "../lib/pubs";
import { LIVE_SQL } from "../config";
import { fetchTransitLines, lineKey, lineTitle, LINE_PREFIX, NEAR_LINE_METRES } from "../lib/lines";
import { featureIcon, filterLabel, MATCH_ON, OPEN_NOW, RATING_DRINK, RATING_PUB, RATING_WELL_KEPT, setFilters, SUN_OUT, toggleFilter, useFilters } from "../lib/filters";
import { WEATHER_CREDIT } from "../lib/sun";
import { useCity, type City } from "../lib/city";
import { useQuery } from "@tanstack/react-query";
import { Toggle } from "./Toggle";
import { Icon } from "./k/Icon";
import { useGlide } from "../lib/glide";

/** One feature chip: filled when confirmed, dashed when unconfirmed, dark when selected */
export function Chip({ label, icon, selected = false, confirmed = true, onClick }: {
  label: string; icon: string; selected?: boolean; confirmed?: boolean; onClick?: () => void;
}) {
  const cls = `fchip${selected ? " on" : ""}${confirmed ? "" : " dashed"}`;
  const body = <><Icon name={icon} />{label}</>;
  return onClick
    ? <button type="button" className={cls} aria-pressed={selected} onClick={onClick}>{body}</button>
    : <span className={cls}>{body}</span>;
}

/** "Filters (2)" */
export function FilterButton({ onOpen }: { onOpen: () => void }) {
  const { selected } = useFilters();
  return <button type="button" className="secondary filter-button" onClick={onOpen}>{selected.length ? `Filters (${selected.length})` : "Filters"}</button>;
}

/** The chosen filters as removable chips, with Clear all */
export function ActiveFilterBar({ features }: { features: FeatureInfo[] }) {
  const { selected, includeUnconfirmed } = useFilters();
  const labels = useMemo(() => Object.fromEntries(features.map((f) => [f.key, f.label])), [features]);
  if (!selected.length) return null;
  return (
    <div className="chips wrap" aria-label="Filters on">
      {selected.map((k) => (
        <button key={k} type="button" className="fchip on" onClick={() => toggleFilter(k)} aria-label={`Remove ${filterLabel(k, labels)} filter`}>
          <Icon name={featureIcon(k)} />{filterLabel(k, labels)} ✕
        </button>
      ))}
      <button type="button" className="link small" onClick={() => setFilters({ selected: [], includeUnconfirmed })}>Clear all</button>
    </div>
  );
}

/** The filter sheet (the app's FilterSheet): Sun's out and Open now, the feature groups, ratings, include unconfirmed */
export function FilterSheet({ open, onClose, count, features, pins, sunReason, city, onMap = false, busyEnough = false }: {
  open: boolean; onClose: () => void; count: number; features: FeatureInfo[]; pins: Record<number, RatingPin>;
  sunReason: string | null; city: City; onMap?: boolean; busyEnough?: boolean;
}) {
  const glide = useGlide<HTMLDivElement>();   // the segmented pill glides (Standard §5.1 #4)
  const filters = useFilters();
  const [fill, setFill] = useStored(PIN_FILL_KEY, "price");
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    document.body.classList.add("sheet-open");
    return () => { document.removeEventListener("keydown", onKey); document.body.classList.remove("sheet-open"); };
  }, [open, onClose]);
  // "8+ <drink>" for the drinks rated most on screen (Guinness always)
  const ratedDrinks = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of Object.values(pins)) for (const d of Object.keys(p.drinks ?? {})) counts[d] = (counts[d] ?? 0) + 1;
    const names = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    if (!names.includes("Guinness")) names.unshift("Guinness");
    return names.slice(0, 6);
  }, [pins]);
  if (!open) return null;
  const on = (k: string) => filters.selected.includes(k);
  const ratingChips = [
    { key: RATING_PUB, label: "Pub 8+" }, { key: RATING_WELL_KEPT, label: "Well-kept" },
    ...ratedDrinks.map((d) => ({ key: RATING_DRINK + d, label: `8+ ${d}` })),
  ];

  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Filters" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-bar">
          <button type="button" className="link" disabled={!filters.selected.length} onClick={() => setFilters({ ...filters, selected: [] })}>Clear</button>
          <strong>Filters</strong>
          <button type="button" className="link strong" onClick={onClose}>
            {filters.selected.length ? (count === 1 ? "Show 1 pub" : `Show ${count} pubs`) : "Done"}
          </button>
        </div>
        <div className="sheet-body stack-s">
          {/* Fill shows (10 Dec): what the map's beer mugs fill up with. Busy only once there's enough data */}
          {onMap && <section>
            <h3 id="fill-shows">Fill shows</h3>
            <div ref={glide} className="segmented glide" role="group" aria-labelledby="fill-shows" data-testid="fill-shows">
              {([["price", "Price"], ["rating", "Rating"], ...(busyEnough ? [["busy", "Busy"]] : [])] as [PinFill, string][]).map(([v, label]) => (
                <button key={v} type="button" aria-pressed={(fill === v) || (v === "price" && fill === "busy" && !busyEnough)} onClick={() => setFill(v)}>{label}</button>
              ))}
            </div>
            <p className="muted small">{fill === "rating" ? "Fuller mug = the pub is rated higher." : fill === "busy" && busyEnough
              ? "Fuller mug = more Pint Trader people there in the last 2 hours. Empty = not enough data."
              : "Fuller mug = a cheaper pint than the other pubs on screen."}</p>
          </section>}
          <section>
            <div className="chips wrap">
              <Chip label="Sun's out" icon={featureIcon(SUN_OUT)} selected={on(SUN_OUT)} onClick={() => toggleFilter(SUN_OUT)} />
              <Chip label="Open now" icon={featureIcon(OPEN_NOW)} selected={on(OPEN_NOW)} onClick={() => toggleFilter(OPEN_NOW)} />
              {LIVE_SQL.matchDay && <Chip label="Match on" icon={featureIcon(MATCH_ON)} selected={on(MATCH_ON)} onClick={() => toggleFilter(MATCH_ON)} />}
            </div>
            <p className="muted small">
              {sunReason ? `${sunReason}. ` : "The sun's out now. "}
              Beer gardens, roof terraces, outdoor seating and waterside pubs while the sun's out. Doesn't check shade from buildings yet.
              {city.weather_source && WEATHER_CREDIT[city.weather_source] ? ` ${WEATHER_CREDIT[city.weather_source]}.` : ""}
            </p>
          </section>
          {LIVE_SQL.lines && <NearALine />}
          {FEATURE_GROUPS.map((group) => {
            const items = features.filter((f) => f.grp === group && f.kind === "yes_no");
            if (!items.length) return null;
            return (
              <section key={group}>
                <h3>{group}</h3>
                <div className="chips wrap">
                  {items.map((f) => <Chip key={f.key} label={f.label} icon={featureIcon(f.key)} selected={on(f.key)} onClick={() => toggleFilter(f.key)} />)}
                </div>
              </section>
            );
          })}
          <section>
            <h3>Ratings</h3>
            <div className="chips wrap">
              {ratingChips.map((c) => <Chip key={c.key} label={c.label} icon={featureIcon(c.key)} selected={on(c.key)} onClick={() => toggleFilter(c.key)} />)}
            </div>
            <p className="muted small">Pub 8+ needs 5 people's ratings; a pint's score needs 3. Well-kept = most people who rated a pint there ticked it.</p>
          </section>
          <section>
            <Toggle label="Include unconfirmed" checked={filters.includeUnconfirmed} onChange={(v) => setFilters({ ...filters, includeUnconfirmed: v })} />
            <p className="muted small">Unconfirmed = from OpenStreetMap, the pub's website or only one or two drinkers so far. Those pubs are shown with a dashed outline. Confirmed = set by the pub, or several drinkers agree.</p>
          </section>
        </div>
      </div>
    </div>
  , document.body);
}

/** "Near a station" (51a, like the app's Filters): one line at a time; the pubs about a 5-minute walk from its stations */
function NearALine() {
  const { city } = useCity();
  const filters = useFilters();
  const lines = useQuery({ queryKey: ["transit_lines", city.id], queryFn: () => fetchTransitLines(city.id), staleTime: 3600_000 });
  const current = filters.selected.find((k) => k.startsWith(LINE_PREFIX)) ?? "";
  const chosen = (lines.data ?? []).find((l) => lineKey(l) === current);
  if (!lines.data?.length) return null;
  return (
    <section>
      <h3 id="near-a-station">Near a station</h3>
      <select aria-labelledby="near-a-station" data-testid="filter-line" value={current}
        onChange={(e) => setFilters({ ...filters, selected: [...filters.selected.filter((k) => !k.startsWith(LINE_PREFIX)), ...(e.target.value ? [e.target.value] : [])] })}>
        <option value="">Any line</option>
        {lines.data.map((l) => <option key={String(l.id)} value={lineKey(l)}>{lineTitle(l)}</option>)}
      </select>
      <p className="muted small">Pubs about a 5-minute walk ({NEAR_LINE_METRES} m) from a station on the line.{chosen ? ` ${chosen.credit}` : ""}</p>
    </section>
  );
}
