import { useEffect, useRef } from "react";
import { AreaSeries, type ISeriesApi } from "lightweight-charts";
import type { PricePoint } from "../../lib/sim";
import { POUNDS, toTime, useChart } from "./useChart";

/** The plain price chart: red when the price rose over the range, green when it fell (like the app) */
export function SimpleChart({ points, emptyText = "The chart fills in as the market moves (every 30 seconds)." }: { points: PricePoint[]; emptyText?: string }) {
  const series = useRef<ISeriesApi<"Area"> | null>(null);
  const rising = points.length >= 2 && points[points.length - 1].price > points[0].price + 0.005;

  const { box, chart, colours } = useChart((c, col) => {
    series.current = c.addSeries(AreaSeries, { lineWidth: 2, priceLineVisible: false, lastValueVisible: true, lineColor: col.down, priceFormat: POUNDS });
    return () => { series.current = null; };
  }, []);

  useEffect(() => {
    if (!series.current || !chart) return;
    const colour = rising ? colours.up : colours.down;
    series.current.applyOptions({ lineColor: colour, topColor: colour + "40", bottomColor: colour + "00" });
    const seen = new Set<number>();
    series.current.setData(points
      .map((p) => ({ time: toTime(p.at), value: p.price }))
      .filter((p) => !seen.has(p.time as number) && seen.add(p.time as number)));
    chart.timeScale().fitContent();
  }, [points, chart, rising, colours]);

  // The chart div is always there (the chart is made once); a note covers it until there are 2 points
  return (
    <div className="chart-wrap">
      <div ref={box} className="chart" style={{ height: 220 }} role="img" aria-label="Price chart" />
      {points.length < 2 && <div className="chart-empty">{emptyText}</div>}
    </div>
  );
}
