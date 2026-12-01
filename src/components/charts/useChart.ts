import { useEffect, useRef, useState } from "react";
import { ColorType, createChart, CrosshairMode, type IChartApi, type Time } from "lightweight-charts";
import { gbp } from "../../lib/format";

/** Price axes in pounds (only on price series: volume and RSI keep plain numbers) */
export const POUNDS = { type: "custom" as const, formatter: (p: number) => gbp(p), minMove: 0.01 };
import { useColours } from "../../lib/theme";

// One Lightweight Charts chart in a div, styled with the app's colours, times in London time.
const london = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", ...opts });
const hm = london({ hour: "2-digit", minute: "2-digit" });
const dayMonth = london({ day: "numeric", month: "short" });
const full = london({ weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export const toTime = (iso: string) => Math.floor(new Date(iso).getTime() / 1000) as Time;
export const timeLabel = (t: Time) => full.format(new Date((t as number) * 1000));

export function useChart(build: (chart: IChartApi, colours: ReturnType<typeof useColours>) => void | (() => void), deps: unknown[]) {
  const box = useRef<HTMLDivElement>(null);
  const colours = useColours();
  const [chart, setChart] = useState<IChartApi | null>(null);

  useEffect(() => {
    if (!box.current) return;
    const c = createChart(box.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: colours.muted,
        fontSize: 11,
        attributionLogo: true,  // TradingView's licence asks for this small logo
        panes: { separatorColor: colours.line, separatorHoverColor: colours.line, enableResize: false },
      },
      grid: { vertLines: { visible: false }, horzLines: { color: colours.line } },
      rightPriceScale: { borderVisible: false },
      timeScale: {
        borderVisible: false, timeVisible: true, secondsVisible: false,
        tickMarkFormatter: (t: Time, type: number) => (type <= 2 ? dayMonth : hm).format(new Date((t as number) * 1000)),
      },
      localization: { locale: "en-GB", timeFormatter: (t: Time) => timeLabel(t) },
      crosshair: { mode: CrosshairMode.Magnet },
      handleScroll: { vertTouchDrag: false },
    });
    setChart(c);
    const cleanup = build(c, colours);
    return () => {
      if (typeof cleanup === "function") cleanup();
      setChart(null);
      c.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colours.theme, ...deps]);

  return { box, chart, colours };
}
