import { ExploreBar, ExploreSwitch } from "../components/ExplorePill";
import { isBounty } from "../lib/pubs";
import { ForYouPanel } from "../nav/NavBar";
import { NEW_NAV } from "../nav/flag";
import { LIVE_SQL } from "../config";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { useQuery } from "@tanstack/react-query";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
// MapLibre works out its worker's address while running, so the build wouldn't copy it: hand it over explicitly
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { fetchPubPoints, fetchPubsIn, featured, livePrice, NO_PRICE_YET, type Pub, type PubPoint } from "../lib/pubs";
import { LONDON, money, useCity, type City } from "../lib/city";
import { matchPub, OUTSIDE_KEYS, setFilters, SUN_OUT, useFilters } from "../lib/filters";
import { useFeatureList, useMatchInputs, useMyLocation } from "../lib/pubHooks";
import { WEATHER_CREDIT } from "../lib/sun";
import { useResolvedTheme } from "../lib/theme";
import { FilterButton, FilterSheet } from "../components/FilterSheet";
import { useAuth } from "../lib/auth";
import { useStored } from "../lib/stored";
import { fetchFriendsHereMap } from "../lib/friends";
import { crownPin, fetchPubCrowns } from "../lib/crown";
import { BAND_WORDS, clusterHeight, fetchBusyLevels, keyWords, mugSvg, PIN_FILL_KEY, priceFill, ratingFill, type PinFill } from "../lib/pinFill";

// The Map tab (the app's PubMapView and MapClusters): OpenFreeMap tiles (OpenStreetMap data) with MapLibre.
// What shows at each zoom, like the app: the whole city = numbered bubbles for every pub; an area = bubbles where pubs
// are close, beer mugs for single pubs (filters apply); streets = every pub as a beer mug, with price labels on the
// best value. How full each mug is shows "Fill shows" from Filters: price (cheaper = fuller), rating or busy (10 Dec).
maplibregl.setWorkerUrl(workerUrl);
const STYLE = { light: "https://tiles.openfreemap.org/styles/positron", dark: "https://tiles.openfreemap.org/styles/dark" };
type Zoom = "city" | "area" | "street";
export const zoomFor = (latitudeDelta: number): Zoom => (latitudeDelta < 0.015 ? "street" : latitudeDelta < 0.06 ? "area" : "city");

export interface Cluster { id: string; lat: number; lng: number; ids: number[] }
/** Group points into a grid of about 6 by 9 cells across the view, fixed to the map so bubbles don't jump while dragging */
export function clusters(points: { id: number; latitude: number; longitude: number }[], latDelta: number, lngDelta: number): Cluster[] {
  const cellLat = Math.max(latDelta / 9, 0.0001), cellLng = Math.max(lngDelta / 6, 0.0001);
  const cells = new Map<string, { id: number; latitude: number; longitude: number }[]>();
  for (const p of points) {
    const key = `${Math.floor(p.latitude / cellLat)}:${Math.floor(p.longitude / cellLng)}`;
    cells.set(key, [...(cells.get(key) ?? []), p]);
  }
  return [...cells].map(([id, ms]) => ({
    id, ids: ms.map((m) => m.id),
    lat: ms.reduce((s, m) => s + m.latitude, 0) / ms.length, lng: ms.reduce((s, m) => s + m.longitude, 0) / ms.length,
  }));
}

interface View { minLat: number; maxLat: number; minLng: number; maxLng: number }
const viewOf = (map: maplibregl.Map): View => {
  const b = map.getBounds();
  return { minLat: b.getSouth(), maxLat: b.getNorth(), minLng: b.getWest(), maxLng: b.getEast() };
};
const inside = (v: View, lat: number, lng: number) => lat >= v.minLat && lat <= v.maxLat && lng >= v.minLng && lng <= v.maxLng;

export function MapPage() {
  const { city } = useCity();
  const theme = useResolvedTheme();
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markers = useRef(new Map<string, maplibregl.Marker>());
  const [view, setView] = useState<View | null>(null);
  const [selected, setSelected] = useState<Pub | null>(null);
  const [sheet, setSheet] = useState(false);
  const [forYou, setForYou] = useState(false);   // the new navigation's For you panel
  const closeForYou = useMemo(() => () => setForYou(false), []);
  const [failed, setFailed] = useState(false);
  const filters = useFilters();
  const me = useMyLocation();
  // Your location is remembered across cities, so only use it when it's inside this city's box: after Find me in
  // Cape Town, switching to London used to send the map to the edge of London's box with no pubs (13 Dec)
  const meHere = me.at && me.at.lat >= city.min_lat && me.at.lat <= city.max_lat && me.at.lng >= city.min_lng && me.at.lng <= city.max_lng ? me.at : null;
  const tapped = useRef(false);
  const [outside, setOutside] = useState(false);
  const { session } = useAuth();
  const [showFriends] = useStored("friendsMapLayer", false);
  const friendsHere = useQuery({ queryKey: ["friends_here_map", session?.user.id], queryFn: fetchFriendsHereMap, enabled: !!session && showFriends, refetchInterval: 60_000 });

  // Fill shows: Price / Rating / Busy. Busy only once the server has enough data (asked when the map opens, and again
  // when Busy is picked); until then the glasses show price
  const [fillChoice] = useStored(PIN_FILL_KEY, "price") as [PinFill, (v: PinFill) => void];
  const busy = useQuery({ queryKey: ["busy_levels"], queryFn: fetchBusyLevels, enabled: LIVE_SQL.busyPins, staleTime: 0, refetchInterval: 5 * 60_000 });
  const busyEnough = !!busy.data?.enough;
  // Crowned pubs (46b): a small crown on the pin, reloaded every 5 minutes and on sign-in (the key has the account)
  const crowns = useQuery({ queryKey: ["pub_crowns", city.id, session?.user.id ?? null], queryFn: () => fetchPubCrowns(city), enabled: LIVE_SQL.crown, staleTime: 5 * 60_000, refetchInterval: 5 * 60_000, retry: false });
  useEffect(() => { if (fillChoice === "busy" && LIVE_SQL.busyPins) busy.refetch(); }, [fillChoice]);   // eslint-disable-line react-hooks/exhaustive-deps
  const fill: PinFill = fillChoice === "busy" && !busyEnough ? "price" : fillChoice === "rating" || fillChoice === "busy" ? fillChoice : "price";

  const latDelta = view ? view.maxLat - view.minLat : 1;
  const zoom = zoomFor(latDelta);
  const points = useQuery({ queryKey: ["pub_points", city.id], queryFn: () => fetchPubPoints(city), staleTime: 30 * 60_000 });
  // Pubs with prices for the area on screen (rounded so small drags reuse what's loaded)
  const loadBox = useMemo(() => {
    if (!view || zoom === "city") return null;
    const r = (n: number) => Math.round(n * 50) / 50;
    return { minLat: r(view.minLat) - 0.02, maxLat: r(view.maxLat) + 0.02, minLng: r(view.minLng) - 0.02, maxLng: r(view.maxLng) + 0.02 };
  }, [view, zoom]);
  const pubs = useQuery({ queryKey: ["pubs-in", loadBox], queryFn: () => fetchPubsIn(loadBox!), enabled: !!loadBox, refetchInterval: 60_000 });
  const onScreen = useMemo(() => (view ? (pubs.data ?? []).filter((p) => inside(view, p.latitude, p.longitude)) : []), [pubs.data, view]);
  const inputs = useMatchInputs(onScreen, city);
  const { data: featureList = [] } = useFeatureList();
  const matching = useMemo(() => onScreen.filter((p) => !filters.selected.length || matchPub(p, filters, inputs) !== "no"), [onScreen, filters, inputs]);
  const outsideOnScreen = onScreen.filter((p) => OUTSIDE_KEYS.some((k) => inputs.features[p.id]?.[k]?.value === true)).length;
  const showSunChip = inputs.sunIsOut && !filters.selected.includes(SUN_OUT) && outsideOnScreen > 0;

  // Start the map once, at the city's centre and inside its box
  useEffect(() => {
    if (!box.current || mapRef.current) return;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: box.current, style: STYLE[theme], center: [city.centre_lng, city.centre_lat], zoom: 13,
        maxBounds: [[city.min_lng - 0.2, city.min_lat - 0.15], [city.max_lng + 0.2, city.max_lat + 0.15]],
        attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false,
      });
    } catch { setFailed(true); return; }
    map.touchZoomRotate.disableRotation();
    map.on("load", () => setView(viewOf(map)));
    map.on("moveend", () => setView(viewOf(map)));
    // "idle" = everything drawn and no movement: marked on the box for the browser tests (they wait for it, not a timer)
    map.on("movestart", () => box.current?.setAttribute("data-map-idle", "false"));
    map.on("idle", () => box.current?.setAttribute("data-map-idle", "true"));
    map.on("click", () => setSelected(null));
    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; markers.current.clear(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city.id]);

  useEffect(() => { mapRef.current?.setStyle(STYLE[theme]); }, [theme]);

  // How full each pub's glass is, and what it says to a screen reader
  const levelOf = useMemo(() => {
    const byPrice = priceFill(onScreen.map((p) => featured(p)).filter((d) => !!d).map((d) => livePrice(d!)));
    const busyById = new Map((busy.data?.pubs ?? []).map((b) => [b.pub_id, b]));
    return (pub: Pub): { level: number | null; words: string } => {
      if (fill === "rating") {
        const score = inputs.pins[pub.id]?.pub_score;
        return { level: ratingFill(score), words: score == null ? "not rated enough yet" : `rated ${score.toFixed(1)}` };
      }
      if (fill === "busy") {
        const b = busyById.get(pub.id);
        return { level: b ? b.level : null, words: b ? `${BAND_WORDS[b.band]} now` : "not enough data on how busy" };
      }
      const pint = featured(pub);
      return { level: byPrice(pint ? livePrice(pint) : null), words: "" };
    };
  }, [onScreen, fill, inputs.pins, busy.data]);

  // Bounty ×2 (PARITY gap 10, 12 Dec, Michael: so Cape Town testers know where to report): unpriced pubs outside London,
  // no price checked in 30 days (rewards_is_bounty). London's map stays as it is, like the app's.
  const showsBounty = (pub: Pub) => LIVE_SQL.rewardsPhotos && city.id !== LONDON && isBounty(pub);

  // What to draw at this zoom
  const shapes = useMemo(() => {
    if (!view) return [];
    const lngDelta = view.maxLng - view.minLng;
    const out: { key: string; lat: number; lng: number; el: () => HTMLElement; onClick: () => void }[] = [];
    const bubble = (c: Cluster) => out.push({
      key: `c:${c.id}:${c.ids.length}`, lat: c.lat, lng: c.lng,
      el: () => clusterMug(c.ids.length),
      onClick: () => mapRef.current?.easeTo({ center: [c.lng, c.lat], zoom: (mapRef.current?.getZoom() ?? 12) + 1.6 }),
    });
    if (zoom === "city" || (zoom === "area" && !filters.selected.length && !pubs.data)) {
      const pts: PubPoint[] = (points.data ?? []).filter((p) => inside(view, p.latitude, p.longitude));
      clusters(pts, latDelta, lngDelta).forEach(bubble);
    } else if (zoom === "area") {
      const byId = new Map(matching.map((p) => [p.id, p]));
      for (const c of clusters(matching, latDelta, lngDelta)) {
        const pub = c.ids.length === 1 ? byId.get(c.ids[0]) : undefined;
        const glass = pub && levelOf(pub);
        if (pub && glass) out.push({
          key: `d:${pub.id}:${fill}:${glass.level?.toFixed(2)}:${selected?.id === pub.id}:${showsBounty(pub)}:${crowns.data?.get(pub.id)}`, lat: pub.latitude, lng: pub.longitude,
          el: () => crownPin(pint(glass.level, null, pinLabel(pub, city, glass.words), selected?.id === pub.id, showsBounty(pub)), crowns.data?.get(pub.id)), onClick: () => setSelected(pub),
        });
        else bubble(c);
      }
    } else {
      // Streets: every pub; price labels on the best value 40 on screen
      const labelled = new Set(matching.filter((p) => featured(p)).sort((a, b) => livePrice(featured(a)!) - livePrice(featured(b)!)).slice(0, 40).map((p) => p.id));
      for (const pub of matching) {
        const drink = featured(pub);
        const faded = filters.selected.length > 0 && matchPub(pub, filters, inputs) === "unconfirmed";
        const glass = levelOf(pub);
        out.push({
          key: `p:${pub.id}:${labelled.has(pub.id)}:${faded}:${drink ? livePrice(drink) : ""}:${inputs.matchOn?.has(pub.id) ?? false}:${fill}:${glass.level?.toFixed(2)}:${selected?.id === pub.id}:${showsBounty(pub)}:${crowns.data?.get(pub.id)}`, lat: pub.latitude, lng: pub.longitude,
          el: () => {
            const e = pint(glass.level, labelled.has(pub.id) && drink ? money(livePrice(drink), city) : null, pinLabel(pub, city, glass.words), selected?.id === pub.id, showsBounty(pub));
            if (faded) e.classList.add("faded");
            if (inputs.matchOn?.has(pub.id)) { e.classList.add("match-on"); e.setAttribute("aria-label", `${e.getAttribute("aria-label") ?? pub.name}, match on now`); }
            return crownPin(e, crowns.data?.get(pub.id));
          },
          onClick: () => setSelected(pub),
        });
      }
    }
    // Friends here now (Friends > Privacy > Show friends on the Map): one marker per pub, usernames only
    for (const f of friendsHere.data ?? []) {
      out.push({
        key: `f:${f.pub_id}:${f.usernames.join(",")}`, lat: f.latitude, lng: f.longitude,
        el: () => button("map-friends", `👥 ${f.usernames.length > 2 ? `${f.usernames.slice(0, 2).join(", ")} +${f.usernames.length - 2}` : f.usernames.join(", ")}`, `Friends at ${f.pub}: ${f.usernames.join(", ")}`),
        onClick: () => { const p = (pubs.data ?? []).find((x) => x.id === f.pub_id); if (p) setSelected(p); else window.location.hash = `#/prices/pub/${f.pub_id}`; },
      });
    }
    if (meHere) out.push({ key: "me", lat: meHere.lat, lng: meHere.lng, el: () => { const d = document.createElement("div"); d.className = "map-me"; d.setAttribute("aria-label", "You are here"); return d; }, onClick: () => {} });
    return out;
  }, [view, zoom, points.data, pubs.data, matching, filters, inputs, latDelta, city, me.at, friendsHere.data, levelOf, fill, selected, meHere, crowns.data]);

  // Keep the markers in step with the shapes (add new ones, remove old ones)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const wanted = new Set(shapes.map((s) => s.key));
    for (const [key, m] of markers.current) if (!wanted.has(key)) { m.remove(); markers.current.delete(key); }
    for (const s of shapes) {
      if (markers.current.has(s.key)) continue;
      const el = s.el();
      el.addEventListener("click", (e) => { e.stopPropagation(); s.onClick(); });
      markers.current.set(s.key, new maplibregl.Marker({ element: el }).setLngLat([s.lng, s.lat]).addTo(map));
    }
  }, [shapes]);

  function findMe() {
    tapped.current = true;
    setOutside(false);
    me.ask();
  }
  // "Explore pubs near me" on the welcome (30 Dec): arrive and find me at once, then forget it (Back won't ask again)
  const arrived = useLocation();
  useEffect(() => {
    if ((arrived.state as { findMe?: boolean } | null)?.findMe) {
      findMe();
      // forget it without a navigation (a late navigate(".") could pull a visitor who has already moved on back to the map)
      const h = window.history.state as { usr?: unknown } | null;
      if (h && typeof h === "object") window.history.replaceState({ ...h, usr: null }, "");
    }
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setOutside(false);
    if (!me.at || !mapRef.current) return;
    if (meHere) mapRef.current.easeTo({ center: [meHere.lng, meHere.lat], zoom: 15.5 });
    else if (tapped.current) setOutside(true);   // only say so when you asked; opening the map stays quiet
    tapped.current = false;
  }, [me.at, city.id]);   // eslint-disable-line react-hooks/exhaustive-deps

  const credit = city.weather_source ? WEATHER_CREDIT[city.weather_source] : undefined;
  return (
    <div className="map-page">
      <h1 className="visually-hidden">Explore: map</h1>
      <ExploreBar />
      <ExploreSwitch showing="map" forYou={NEW_NAV ? { open: forYou, setOpen: setForYou } : undefined} />
      <div ref={box} className="map" role="region" aria-label={`Map of ${city.name} pubs`} />
      {failed && <p className="notice map-note">This browser can't draw the map (WebGL is off). The Prices tab has every pub.</p>}
      <div className="map-controls">
        <FilterButton onOpen={() => setSheet(true)} />
        {showSunChip && (
          <button type="button" className="fchip sun" onClick={() => setFilters({ ...filters, selected: [...filters.selected, SUN_OUT] })}>☀️ Sun's out · {outsideOnScreen}</button>
        )}
        <button type="button" className="map-locate secondary" onClick={findMe} disabled={me.asking} aria-label="Find me">📍</button>
      </div>
      {zoom === "city" && filters.selected.length > 0 && <p className="map-note notice small">Zoom in to use filters</p>}
      {zoom !== "city" && filters.selected.length > 0 && pubs.data && matching.length === 0 && <p className="map-note notice small">No pubs here match your filters</p>}
      {me.problem && <p className="map-note notice small">{me.problem}</p>}
      {outside && !me.problem && <p className="map-note notice small" role="status" data-testid="map-outside-city">You're not in {city.name}, so the map stays here.</p>}
      {showSunChip && credit && <p className="map-credit tiny">{credit}</p>}
      {zoom !== "city" && <MapKey fill={fill} />}

      {selected && (
        <div className="map-card card" role="dialog" aria-label={selected.name}>
          <div className="row-between">
            <span className="grow"><span className="row-title block">{selected.name}</span>
              <span className="muted small">{featured(selected) ? `${featured(selected)!.name} · ${money(livePrice(featured(selected)!), city)}` : <span data-testid="no-price-yet">{NO_PRICE_YET}</span>}
                {featured(selected) && LIVE_SQL.rewardsPhotos && !selected.on_pint_trader && isBounty(selected) && <span className="strong accent"> · Bounty ×2</span>}</span></span>
            <button className="link" aria-label="Close" onClick={() => setSelected(null)}>✕</button>
          </div>
          <div className="button-row start">
            <Link className="button primary" to={`/prices/pub/${selected.id}`}>Open pub page</Link>
            <Link className="button secondary-button" to={`/prices/pub/${selected.id}?rate=1`}>⭐ Rate</Link>
          </div>
        </div>
      )}

      {NEW_NAV && forYou && <ForYouPanel onClose={closeForYou} />}
      <FilterSheet open={sheet} onClose={() => setSheet(false)} count={matching.length} features={featureList} pins={inputs.pins}
        sunReason={inputs.sunReason} city={city} onMap busyEnough={LIVE_SQL.busyPins && busyEnough} />
    </div>
  );
}

function button(className: string, text: string, label: string): HTMLElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = className;
  b.textContent = text;
  b.setAttribute("aria-label", label);
  return b;
}
const pinLabel = (p: Pub, city: City, extra = "") => {
  const drink = featured(p);
  return (drink ? `${p.name}, ${drink.name} ${money(livePrice(drink), city)}` : `${p.name}, no price yet`) + (extra ? `, ${extra}` : "");
};

/** A pub on the map: a beer mug filled to its level (28 tall, 34 with the amber ring when selected), with the price
 *  beside it on the best value */
function pint(level: number | null, price: string | null, label: string, selected = false, bounty = false): HTMLElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = `map-pint${level == null ? " empty" : ""}${price ? " priced" : ""}${selected ? " selected" : ""}${bounty ? " bounty" : ""}`;
  b.setAttribute("aria-label", bounty ? `${label}, bounty: double Price Scout points` : label);
  if (selected) b.setAttribute("aria-pressed", "true");
  const mug = document.createElement("span");
  mug.className = "map-pint-mug";
  mug.innerHTML = mugSvg(level, { height: selected ? 34 : 28, selected });
  if (bounty) { const x = document.createElement("span"); x.className = "map-pint-bounty"; x.textContent = "×2"; x.setAttribute("aria-hidden", "true"); mug.append(x); }
  b.append(mug);
  if (price) { const t = document.createElement("span"); t.className = "map-pint-price"; t.textContent = price; b.append(t); }
  return b;
}

/** Pubs close together: a full mug with the count on it, 32 / 36 / 40 tall by how many */
function clusterMug(n: number): HTMLElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "map-bubble map-mug-cluster";
  b.setAttribute("aria-label", `${n} pubs here. Zoom in`);
  b.innerHTML = mugSvg(1, { height: clusterHeight(n), count: n >= 1000 ? "999+" : String(n) });
  return b;
}

/** The small key on the map: what a full and an empty mug mean for the measure picked in Filters */
function MapKey({ fill }: { fill: PinFill }) {
  const words = keyWords(fill);
  return (
    <div className="map-key" role="note" aria-label="Map key" data-testid="map-key">
      <span className="map-key-row"><span className="map-key-glass" dangerouslySetInnerHTML={{ __html: mugSvg(1, { height: 18 }) }} />{words.full}</span>
      <span className="map-key-row"><span className="map-key-glass empty" dangerouslySetInnerHTML={{ __html: mugSvg(null, { height: 18 }) }} />{words.empty}</span>
    </div>
  );
}
