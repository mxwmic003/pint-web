// Number odometer (Enzula Design Standard §5.1 #12; the app's KOdometer): when a balance, points or a count changes,
// each digit rolls from its old value to its new one with the expressive spring, so the change is seen, not just
// swapped. At rest it's plain text (screen readers, copying and tests read the number as it is); only while a change
// rolls (MOTION.expressive) are the rolling digits laid over it, and the text under them is invisible for that moment.
// The first show doesn't roll. Reduce Motion: the new number at once. The Market's split-flap prices (FlapText) stay.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MOTION, reducedMotion } from "../lib/motion";

type Roll = { from: string; to: string; go: boolean };

export function Odometer({ text, testid, className }: { text: string; testid?: string; className?: string }) {
  const prev = useRef(text);
  const [roll, setRoll] = useState<Roll | null>(null);
  useLayoutEffect(() => {
    if (prev.current === text) return;
    const from = prev.current;
    prev.current = text;
    if (reducedMotion()) { setRoll(null); return; }
    setRoll({ from, to: text, go: false });   // the old digits first, then (next frame) roll to the new ones
  }, [text]);
  useEffect(() => {
    if (!roll) return;
    if (!roll.go) {
      let f = requestAnimationFrame(() => { f = requestAnimationFrame(() => setRoll((r) => (r ? { ...r, go: true } : r))); });
      return () => cancelAnimationFrame(f);
    }
    const t = window.setTimeout(() => setRoll(null), MOTION.expressive + 80);
    return () => window.clearTimeout(t);
  }, [roll]);

  return (
    <span className={`odo${className ? ` ${className}` : ""}`} data-rolling={roll ? "1" : undefined}>
      <span className="odo-text" data-testid={testid}>{text}</span>
      {roll && <Digits from={roll.from} to={roll.to} go={roll.go} />}
    </span>
  );
}

/** The rolling picture, lined up from the right (so 99 → 100 rolls the units and tens, and a hundreds digit appears) */
function Digits({ from, to, go }: { from: string; to: string; go: boolean }) {
  const chars = [...to];
  const old = [...from];
  return (
    <span className="odo-roll" aria-hidden="true">
      {chars.map((c, i) => {
        const place = chars.length - i;
        const was = old[old.length - place];
        if (!/\d/.test(c)) return <span key={`c${place}`} className="odo-char" data-c={c} />;   // drawn by CSS
        const d = go || !was || !/\d/.test(was) ? Number(c) : Number(was);
        return <span key={`d${place}`} className="odo-col" style={{ "--d": d } as React.CSSProperties} />;
      })}
    </span>
  );
}
