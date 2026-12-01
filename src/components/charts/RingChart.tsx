// The app's allocation ring (Swift Charts SectorMark: inner radius 62%, a 1.5-point inset on each side), drawn in SVG.
// The gaps are a card-coloured outline (3px, like the app's two 1.5-point insets), so they're even at every radius.
export interface Slice { name: string; value: number; colour?: string; opacity?: number }

const SIZE = 150;
const R = SIZE / 2;
const INNER = R * 0.62;

/** Colour for the i-th slice: the app's default chart colours (light and dark set in styles.css) */
export const sliceColour = (i: number) => `var(--c${(i % 8) + 1})`;

/** The path for one ring segment from a0 to a1 degrees (0 = top, clockwise) */
export function segmentPath(a0: number, a1: number, outer = R, inner = INNER, cx = R, cy = R): string {
  const pt = (r: number, a: number) => {
    const rad = ((a - 90) * Math.PI) / 180;
    return `${(cx + r * Math.cos(rad)).toFixed(2)} ${(cy + r * Math.sin(rad)).toFixed(2)}`;
  };
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M${pt(outer, a0)}A${outer} ${outer} 0 ${large} 1 ${pt(outer, a1)}L${pt(inner, a1)}A${inner} ${inner} 0 ${large} 0 ${pt(inner, a0)}Z`;
}

/** Start and end angles for each slice */
export function sliceAngles(values: number[]): [number, number][] {
  const sum = values.reduce((s, v) => s + v, 0);
  if (sum <= 0) return values.map(() => [0, 0]);
  let at = 0;
  return values.map((v) => {
    const start = at;
    at += (v / sum) * 360;
    // a full circle can't be one arc: stop just short
    return [start, Math.min(at, start + 359.99)];
  });
}

export function RingChart<S extends Slice>({ slices, centre, centreLabel, onPick, detail }: {
  slices: S[]; centre: string; centreLabel: string;
  /** Tap a slice (or its legend row) to open it; Cash never opens */
  onPick?: (name: string) => void;
  /** A second line under a legend row (a drink's value and profit or loss) */
  detail?: (slice: S) => React.ReactNode;
}) {
  const angles = sliceAngles(slices.map((s) => s.value));
  const sum = slices.reduce((s, v) => s + v.value, 0);
  const pct = (s: Slice) => (sum > 0 ? Math.round((s.value / sum) * 100) : 0);
  const opens = (s: Slice) => !!onPick && s.name !== "Cash";
  return (
    <div className="ring-wrap">
      <svg className="ring" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img"
        aria-label={`Allocation: ${slices.map((s) => `${s.name} ${pct(s)}%`).join(", ")}`}>
        {slices.map((s, i) => (
          <path key={s.name} d={segmentPath(angles[i][0], angles[i][1])} fill={s.colour ?? sliceColour(i)} fillOpacity={s.opacity ?? 1}
            stroke={slices.length > 1 ? "var(--card)" : "none"} strokeWidth={3} strokeLinejoin="round"
            className={opens(s) ? "ring-slice-open" : undefined} onClick={opens(s) ? () => onPick!(s.name) : undefined} />
        ))}
        <text x={R} y={R - 2} textAnchor="middle" className="ring-number">{centre}</text>
        <text x={R} y={R + 16} textAnchor="middle" className="ring-label">{centreLabel}</text>
      </svg>
      <ul className="ring-legend">
        {slices.map((s, i) => {
          const line = (
            <>
              <span className="dot9" style={{ background: s.colour ?? sliceColour(i), opacity: s.opacity ?? 1 }} />
              <span className="grow one-line">{s.name}</span>
              <span className="mono strong">{pct(s)}%</span>
              {opens(s) && <span className="muted small" aria-hidden>›</span>}
            </>
          );
          return (
            <li key={s.name} aria-label={detail ? s.name : undefined}>
              {opens(s)
                ? <button type="button" className="ring-row" aria-label={`${s.name} ${pct(s)}%: show its drinks`} onClick={() => onPick!(s.name)}>{line}</button>
                : <span className="ring-row">{line}</span>}
              {detail && <div className="ring-detail">{detail(s)}</div>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
