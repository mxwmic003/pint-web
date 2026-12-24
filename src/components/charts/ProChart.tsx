import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CandlestickSeries, HistogramSeries, LineSeries, LineStyle, type ISeriesApi, type MouseEventParams, type Time,
} from "lightweight-charts";
import { CANDLE_INTERVALS, fetchCandles, type Candle } from "../../lib/sim";
import { bollinger, rsi, sma } from "../../lib/indicators";
import { pc } from "../../lib/format";
import { useStored } from "../../lib/stored";
import { Segmented } from "../PageHeader";
import { POUNDS, timeLabel, toTime, useChart } from "./useChart";
import { report } from "../../lib/monitoring";
import { useCity } from "../../lib/city";
import { SkeletonChart } from "../Skeleton";

// Pro charts (the app's step 7): candles, MA 20/50, Bollinger bands, volume (people and bots) and RSI 14, in three
// panes that scroll together. Candles come from the server (sim_candles); the indicators are worked out here with the
// same maths as the app (indicators.ts, checked against the app). Labels describe, never advise.

type Series = {
  candles: ISeriesApi<"Candlestick">; ma20: ISeriesApi<"Line">; ma50: ISeriesApi<"Line">;
  upper: ISeriesApi<"Line">; middle: ISeriesApi<"Line">; lower: ISeriesApi<"Line">;
  volume: ISeriesApi<"Histogram">; people: ISeriesApi<"Histogram">; rsi: ISeriesApi<"Line">;
};

export function ProChart({ drinkName }: { drinkName: string }) {
  const { city } = useCity();
  const [interval, setInterval] = useStored("proChartInterval", "15m");
  const [showMA, setShowMA] = useStored("proShowMA", true);
  const [showBands, setShowBands] = useStored("proShowBands", false);
  const minutes = CANDLE_INTERVALS.find((i) => i.label === interval)?.minutes ?? 15;
  const { data: candles = [], isPending, isError } = useQuery({
    queryKey: ["candles", drinkName, minutes],
    queryFn: () => fetchCandles(drinkName, minutes, city).catch((e) => { report(e, "pro-charts"); throw e; }),
    refetchInterval: 30_000,
  });

  const maths = useMemo(() => {
    const closes = candles.map((c) => c.close);
    return { ma20: sma(closes, 20), ma50: sma(closes, 50), bands: bollinger(closes), rsi: rsi(closes) };
  }, [candles]);

  const series = useRef<Series | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const fitted = useRef("");

  const { box, chart, colours } = useChart((c, col) => {
    const line = (color: string, width: 1 | 2 = 1, pane = 0) =>
      c.addSeries(LineSeries, { color, lineWidth: width, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, priceFormat: POUNDS }, pane);
    const s: Series = {
      upper: line(col.band), middle: line(col.band), lower: line(col.band),
      candles: c.addSeries(CandlestickSeries, {
        upColor: col.up, downColor: col.down, wickUpColor: col.up, wickDownColor: col.down, borderVisible: false,
        priceLineVisible: false, priceFormat: POUNDS,
      }, 0),
      ma20: line(col.ma20, 2), ma50: line(col.ma50, 2),
      volume: c.addSeries(HistogramSeries, { color: col.muted + "59", priceFormat: { type: "volume" }, priceLineVisible: false, lastValueVisible: false }, 1),
      people: c.addSeries(HistogramSeries, { color: col.muted, priceFormat: { type: "volume" }, priceLineVisible: false, lastValueVisible: false }, 1),
      rsi: c.addSeries(LineSeries, { color: col.accent, lineWidth: 2, priceLineVisible: false, lastValueVisible: false,
        autoscaleInfoProvider: () => ({ priceRange: { minValue: 0, maxValue: 100 } }),
        priceFormat: { type: "custom", formatter: (v: number) => v.toFixed(0) } }, 2),
    };
    s.middle.applyOptions({ lineStyle: LineStyle.Dotted });
    for (const level of [30, 70]) {
      s.rsi.createPriceLine({ price: level, color: col.line, lineStyle: LineStyle.Dashed, lineWidth: 1, axisLabelVisible: true, title: "" });
    }
    const panes = c.panes();
    panes[0]?.setHeight(220);
    panes[1]?.setHeight(64);
    panes[2]?.setHeight(76);
    series.current = s;
    fitted.current = "";
    const onMove = (p: MouseEventParams<Time>) => setHover(p.logical == null ? null : Math.round(p.logical));
    c.subscribeCrosshairMove(onMove);
    return () => { c.unsubscribeCrosshairMove(onMove); series.current = null; };
  }, []);

  useEffect(() => {
    const s = series.current;
    if (!s || !chart) return;
    const t = (c: Candle) => toTime(c.at);
    const values = (xs: (number | null)[]) => xs.flatMap((v, i) => (v == null ? [] : [{ time: t(candles[i]), value: v }]));
    s.candles.setData(candles.map((c) => ({ time: t(c), open: c.open, high: c.high, low: c.low, close: c.close })));
    s.volume.setData(candles.map((c) => ({ time: t(c), value: c.volume })));
    s.people.setData(candles.map((c) => ({ time: t(c), value: c.people_volume })));
    s.rsi.setData(values(maths.rsi));
    s.ma20.setData(showMA ? values(maths.ma20) : []);
    s.ma50.setData(showMA ? values(maths.ma50) : []);
    s.upper.setData(showBands ? values(maths.bands.map((b) => b?.upper ?? null)) : []);
    s.middle.setData(showBands ? values(maths.bands.map((b) => b?.middle ?? null)) : []);
    s.lower.setData(showBands ? values(maths.bands.map((b) => b?.lower ?? null)) : []);
    const key = `${drinkName}-${minutes}-${colours.theme}`;
    if (candles.length && fitted.current !== key) {
      // Show the latest 60 candles (scroll or pinch for more), like the app
      chart.timeScale().setVisibleLogicalRange({ from: Math.max(candles.length - 60, 0) - 0.5, to: candles.length - 0.5 });
      fitted.current = key;
    }
  }, [candles, maths, showMA, showBands, chart, drinkName, minutes, colours.theme]);

  const i = hover != null && hover >= 0 && hover < candles.length ? hover : candles.length - 1;
  const c = candles[i];
  const detail = c ? [
    timeLabel(toTime(c.at)), `O ${pc(c.open)}`, `H ${pc(c.high)}`, `L ${pc(c.low)}`, `C ${pc(c.close)}`,
    `Vol ${c.volume}${c.people_volume > 0 ? ` (people ${c.people_volume})` : ""}`,
    ...(showMA && maths.ma20[i] != null ? [`MA20 ${pc(maths.ma20[i]!)}`] : []),
    ...(showMA && maths.ma50[i] != null ? [`MA50 ${pc(maths.ma50[i]!)}`] : []),
    ...(maths.rsi[i] != null ? [`RSI ${Math.round(maths.rsi[i]!)}`] : []),
  ].join(" · ") : "";

  return (
    <section className="card stack-s">
      <Segmented label="Candle length" value={interval} onChange={setInterval}
        options={CANDLE_INTERVALS.map((x) => ({ label: x.label, value: x.label }))} />
      <div className="chips small-chips">
        <button className={`chip ${showMA ? "on-outline" : ""}`} aria-pressed={showMA} onClick={() => setShowMA(!showMA)}>
          <span className="dot" style={{ background: colours.ma20 }} />MA 20 · <span className="dot" style={{ background: colours.ma50 }} />50
        </button>
        <button className={`chip ${showBands ? "on-outline" : ""}`} aria-pressed={showBands} onClick={() => setShowBands(!showBands)}>
          <span className="dot" style={{ background: colours.band }} />Bollinger
        </button>
      </div>
      <p className="mono small detail" aria-live="polite">{detail || " "}</p>
      <div className="chart-wrap">
        <div ref={box} className="chart" style={{ height: 380 }} role="img"
          aria-label={`Candlestick chart of ${drinkName}, ${interval} candles, with volume and RSI 14`} />
        <span className="pane-label" style={{ top: 232 }}>VOLUME</span>
        <span className="pane-label" style={{ top: 300 }}>RSI 14</span>
        {candles.length < 2 && (
          <div className="chart-empty">{isPending ? <SkeletonChart height={120} label="Loading candles…" /> : isError ? "The candles couldn't load. They'll try again shortly." : "Candles fill in as the market moves."}</div>
        )}
      </div>
      <details className="explain">
        <summary>What these lines are</summary>
        <p>Each candle is one {interval}: its body runs from the first price to the last (red when the price rose, green when it fell) and the thin line from the highest to the lowest price.</p>
        <p>MA 20 and MA 50 are the average closing price over the last 20 and 50 candles.</p>
        <p>Bollinger bands are the 20-candle average plus and minus two standard deviations: how widely prices spread.</p>
        <p>RSI (14) compares the average rise and the average fall over the last 14 candles, from 0 to 100.</p>
        <p>Volume is practice pints traded; the darker part was traded by people, the rest by the practice bots.</p>
        <p>These describe what prices did. They don't say what will happen next.</p>
      </details>
    </section>
  );
}
