import { useEffect, useState } from "react";

/** True when the person has asked for less motion (then everything shows in its final state at once) */
export function prefersLessMotion(): boolean {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const FLAP_MS = 70;
/** How many times tile number `position` (0 = the first letter) flips before landing: ~6 + 2 × position (9 Dec) */
export const flipsFor = (position: number) => 6 + 2 * position;

/** The departures-board name (Design K, 9 Dec): each tile cycles through random letters before landing on its own,
 *  left to right, like an old airport board. It runs when it appears and, with `repeatMs`, again every so often
 *  (Home: every 60 s). Screen readers get the plain words; the tiles are hidden from them. With reduced motion the
 *  final letters show at once. */
export function FlapText({ text, rows, size = "lg", repeatMs }: { text: string; rows?: string[]; size?: "lg" | "sm"; repeatMs?: number }) {
  const lines = (rows ?? [text]).map((l) => l.toUpperCase());
  const total = lines.reduce((n, l) => n + [...l].filter((c) => c !== " ").length, 0);
  const lastTick = flipsFor(Math.max(total - 1, 0));
  // tick = how many 70 ms flips have happened in this run; from flipsFor(position) on, a tile shows its own letter
  const [tick, setTick] = useState(() => (prefersLessMotion() ? Infinity : 0));

  useEffect(() => {
    if (prefersLessMotion()) { setTick(Infinity); return; }
    let timer: number | undefined;
    const run = () => {
      window.clearInterval(timer);
      let t = 0;
      setTick(0);
      timer = window.setInterval(() => {
        t += 1;
        setTick(t);
        if (t >= lastTick) window.clearInterval(timer);
      }, FLAP_MS);
    };
    run();
    const again = repeatMs ? window.setInterval(() => { if (document.visibilityState === "visible") run(); }, repeatMs) : undefined;
    return () => { window.clearInterval(timer); window.clearInterval(again); };
  }, [text, repeatMs, lastTick]);

  let position = 0;
  return (
    <span className={`k-flap k-flap-${size}`} style={{ flexDirection: rows ? "column" : "row" }} data-testid="flap-text"
      data-settled={tick >= lastTick ? "true" : "false"}>
      <span className="visually-hidden">{text}</span>
      {lines.map((line, r) => (
        <span key={r} className="k-flap-row" aria-hidden="true">
          {[...line].map((ch, j) => {
            if (ch === " ") return <span key={j} className="k-tile k-space" />;
            const cycling = tick < flipsFor(position++);
            const shown = cycling ? LETTERS[Math.floor(Math.random() * LETTERS.length)] : ch;
            // a new key on every flip replays the short flap animation
            return <span key={cycling ? `${j}-${tick}` : `${j}-done`} className={`k-tile${cycling ? " k-flapping" : ""}`}>{shown}</span>;
          })}
        </span>
      ))}
    </span>
  );
}
