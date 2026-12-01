import { useEffect, useRef } from "react";
import { LineSeries, LineStyle, type ISeriesApi } from "lightweight-charts";
import type { PerformancePoint } from "../../lib/sim";
import { POUNDS, toTime, useChart } from "./useChart";

/** You (brass) against the whole practice market (dashed grey), like the app */
export function PerformanceChart({ points }: { points: PerformancePoint[] }) {
  const you = useRef<ISeriesApi<"Line"> | null>(null);
  const market = useRef<ISeriesApi<"Line"> | null>(null);
  const { box, chart } = useChart((c, col) => {
    market.current = c.addSeries(LineSeries, { color: col.muted, lineWidth: 2, lineStyle: LineStyle.Dashed, priceLineVisible: false, lastValueVisible: false, title: "Market", priceFormat: POUNDS });
    you.current = c.addSeries(LineSeries, { color: col.accent, lineWidth: 3, priceLineVisible: false, title: "You", priceFormat: POUNDS });
    return () => { you.current = null; market.current = null; };
  }, []);
  useEffect(() => {
    if (!chart || !you.current || !market.current) return;
    you.current.setData(points.map((p) => ({ time: toTime(p.at), value: p.total })));
    market.current.setData(points.flatMap((p) => (p.market == null ? [] : [{ time: toTime(p.at), value: p.market }])));
    chart.timeScale().fitContent();
  }, [points, chart]);
  return (
    <div className="chart-wrap">
      <div ref={box} className="chart" style={{ height: 220 }} role="img" aria-label="Your value against the market" />
      {points.length < 2 && <div className="chart-empty">Your value is recorded every 15 minutes, so this chart fills in over the next hour or so.</div>}
    </div>
  );
}
