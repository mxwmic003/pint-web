import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCity } from "../lib/city";
import { fetchPubsById } from "../lib/pubs";
import { serverMessage } from "../lib/sim";
import { createCrawlWithStops, likesFromPreferences, PACE_NOTE } from "../lib/crawls";
import { crawlAlongLine, fetchLineStations, fetchPubsNearLine, fetchTransitLines, lineTitle, stationsInOrder, type LineStop } from "../lib/lines";

const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

// Plan a crawl › Along a line (51a, like the app): a line, where to start, which way (the end of the line or a station),
// 2–5 stops. The server picks one pub per station in turn (priced pubs first, each within 2 km of the last); every stop
// can be changed for another pub near the same station, removed or moved, then saved as an ordinary crawl.
export function LineCrawl({ startsAt, setStartsAt, minutes }: { startsAt: string; setStartsAt: (v: string) => void; minutes: number }) {
  const { city } = useCity();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const lines = useQuery({ queryKey: ["transit_lines", city.id], queryFn: () => fetchTransitLines(city.id), staleTime: 3600_000 });
  const [lineId, setLineId] = useState("");
  const line = (lines.data ?? []).find((l) => String(l.id) === lineId) ?? null;
  const stations = useQuery({ queryKey: ["line_stations", lineId], queryFn: () => fetchLineStations(lineId), enabled: !!lineId, staleTime: 3600_000 });
  const ordered = useMemo(() => stationsInOrder(stations.data ?? []), [stations.data]);
  const near = useQuery({ queryKey: ["pubs_near_line", lineId, 500], queryFn: () => fetchPubsNearLine(lineId, 500), enabled: !!lineId, staleTime: 3600_000 });
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");   // "" = the end of the line
  const [stops, setStops] = useState(4);
  const [chosen, setChosen] = useState<LineStop[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function plan() {
    if (!line || !from) { setMessage("Choose a line and where to start."); return; }
    setBusy(true); setMessage(null);
    try {
      const s = await crawlAlongLine({ line: line.id, from, to: to || null, stops });
      setChosen(s);
      if (s.length < 2) setMessage("Not enough pubs near the stations that way. Try the other direction or another start.");
    } catch (e) { setMessage(serverMessage(e)); }
    finally { setBusy(false); }
  }
  async function save() {
    if (!line) return;
    setBusy(true); setMessage(null);
    try {
      const code = await createCrawlWithStops({ title: `${lineTitle(line)} crawl`, pubIds: chosen.map((c) => c.pub_id),
        startsAt: new Date(startsAt).toISOString(), minutes, likes: likesFromPreferences() });
      qc.invalidateQueries({ queryKey: ["my_crawls"] });
      navigate(`/crawl/${code}`);
    } catch (e) { setMessage(serverMessage(e)); setBusy(false); }
  }
  // the names of the other pubs near the chosen stations, for Change (pubs_near_line gives ids only)
  const otherIds = useMemo(() => {
    const at = new Set(chosen.map((c) => String(c.station_id)));
    return [...new Set((near.data ?? []).filter((p) => at.has(String(p.station_id))).map((p) => p.pub_id))].sort((a, b) => a - b);
  }, [chosen, near.data]);
  const names = useQuery({ queryKey: ["pubs-by-id", otherIds], queryFn: () => fetchPubsById(otherIds), enabled: otherIds.length > 0, staleTime: 60_000 });
  const pubName = (id: number) => names.data?.find((p) => p.id === id)?.name ?? "";
  const move = (i: number, by: number) => setChosen((c) => { const n = [...c]; const [x] = n.splice(i, 1); n.splice(i + by, 0, x); return n; });
  const othersAt = (stationId: LineStop["station_id"]) => (near.data ?? [])
    .filter((p) => String(p.station_id) === String(stationId) && !chosen.some((c) => c.pub_id === p.pub_id) && pubName(p.pub_id));

  return (
    <>
      <section className="card form stack-s" aria-label="Along a line">
        <label>Line<select data-testid="line-pick" value={lineId} onChange={(e) => { setLineId(e.target.value); setFrom(""); setTo(""); setChosen([]); }}>
          <option value="">Choose a line</option>
          {(lines.data ?? []).map((l) => <option key={String(l.id)} value={String(l.id)}>{lineTitle(l)}</option>)}
        </select></label>
        {line && <>
          <label>From<select data-testid="line-from" value={from} onChange={(e) => setFrom(e.target.value)}>
            <option value="">Choose a station</option>
            {ordered.map((s) => <option key={String(s.station_id)} value={String(s.station_id)}>{s.name}</option>)}
          </select></label>
          <label>Towards<select data-testid="line-to" value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="">End of the line</option>
            {ordered.filter((s) => String(s.station_id) !== from).map((s) => <option key={String(s.station_id)} value={String(s.station_id)}>{s.name}</option>)}
          </select></label>
          <label>Starts<input type="datetime-local" value={startsAt} min={local(new Date())} max={local(new Date(Date.now() + 14 * 86_400_000))} onChange={(e) => setStartsAt(e.target.value)} /></label>
          <label>Stops<select value={stops} onChange={(e) => setStops(Number(e.target.value))}>{[2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} stops</option>)}</select></label>
        </>}
        <button type="button" className="primary" disabled={busy || !line || !from} onClick={plan}>{busy && !chosen.length ? "Planning…" : chosen.length ? "Plan again" : "Plan"}</button>
        {message && <p className="error" role="alert">{message}</p>}
        {line && <p className="muted tiny" data-testid="line-credit">{line.credit}</p>}
      </section>

      {line && chosen.length > 0 && (
        <section className="card stack-s" aria-label="Your stops">
          <h2>{lineTitle(line)} crawl</h2>
          <ol className="rows">
            {chosen.map((c, i) => {
              const others = othersAt(c.station_id);
              return (
                <li key={c.pub_id} className="row" data-testid="line-stop" style={{ alignItems: "flex-start" }}>
                  <span className="stop-number" aria-hidden="true">{i + 1}</span>
                  <span className="grow">
                    <strong className="block">{c.pub_name}</strong>
                    <span className="muted small block">{`${c.metres_to_station} m from ${c.station_name}`}{c.stations_skipped > 0 ? ` · ${c.stations_skipped} quiet station${c.stations_skipped === 1 ? "" : "s"} skipped` : ""}</span>
                    {others.length > 0 && (
                      <select aria-label={`Change stop ${i + 1}`} value="" onChange={(e) => {
                        const o = others.find((x) => x.pub_id === Number(e.target.value));
                        if (o) setChosen((cur) => cur.map((x, j) => (j === i ? { ...x, pub_id: o.pub_id, pub_name: pubName(o.pub_id), metres_to_station: o.metres } : x)));
                      }}>
                        <option value="">Change…</option>
                        {others.map((o) => <option key={o.pub_id} value={o.pub_id}>{pubName(o.pub_id)} · {o.metres} m</option>)}
                      </select>
                    )}
                  </span>
                  <span className="button-row">
                    <button type="button" className="secondary small" aria-label={`Move stop ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                    <button type="button" className="secondary small" aria-label={`Move stop ${i + 1} down`} disabled={i === chosen.length - 1} onClick={() => move(i, 1)}>↓</button>
                    <button type="button" className="secondary danger small" aria-label={`Remove stop ${i + 1}`} disabled={chosen.length <= 2}
                      onClick={() => setChosen((cur) => cur.filter((_, j) => j !== i))}>✕</button>
                  </span>
                </li>
              );
            })}
          </ol>
          <button type="button" className="primary" disabled={busy || chosen.length < 2} onClick={save}>{busy ? "Saving…" : "Save the crawl"}</button>
          <p className="muted tiny">{PACE_NOTE}</p>
          <p className="muted tiny">{line.credit}</p>
        </section>
      )}
    </>
  );
}
