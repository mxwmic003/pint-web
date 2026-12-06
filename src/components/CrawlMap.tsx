import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { useResolvedTheme } from "../lib/theme";
import type { CrawlStop } from "../lib/crawls";

maplibregl.setWorkerUrl(workerUrl);
const STYLE = { light: "https://tiles.openfreemap.org/styles/positron", dark: "https://tiles.openfreemap.org/styles/dark" };

/** The crawl's stops, numbered, joined by straight lines (the app draws walking routes; straight lines on the web for now) */
export default function CrawlMap({ stops }: { stops: CrawlStop[] }) {
  const box = useRef<HTMLDivElement>(null);
  const theme = useResolvedTheme();
  const pts = stops.filter((s) => s.latitude != null && s.longitude != null).map((s) => ({ n: s.position, name: s.pub, ll: [s.longitude!, s.latitude!] as [number, number] }));
  const key = pts.map((p) => `${p.n}:${p.ll.join(",")}`).join("|");

  useEffect(() => {
    if (!box.current || pts.length === 0) return;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({ container: box.current, style: STYLE[theme], center: pts[0].ll, zoom: 15, attributionControl: { compact: true }, dragRotate: false });
    } catch { return; }
    const bounds = new maplibregl.LngLatBounds(pts[0].ll, pts[0].ll);
    for (const p of pts) {
      bounds.extend(p.ll);
      const el = document.createElement("div");
      el.className = "crawl-pin";
      el.textContent = String(p.n);
      el.setAttribute("aria-label", `Stop ${p.n}: ${p.name}`);
      new maplibregl.Marker({ element: el }).setLngLat(p.ll).addTo(map);
    }
    map.on("load", () => {
      map.addSource("route", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: pts.map((p) => p.ll) } } });
      map.addLayer({ id: "route", type: "line", source: "route", paint: { "line-color": "#C9A54A", "line-width": 4, "line-dasharray": [2, 1] } });
      if (pts.length > 1) map.fitBounds(bounds, { padding: 40, maxZoom: 16, duration: 0 });
    });
    return () => map.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, theme]);

  return <div ref={box} className="crawl-map" data-testid="crawl-map" role="region" aria-label="Map of the crawl" />;
}
