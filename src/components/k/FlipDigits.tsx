import { useEffect, useRef, useState } from "react";
import { prefersLessMotion } from "./FlapText";

/** How each character ticks from `from` to `to` (lined up from the right): a changed digit counts up through the
 *  numbers to its new value (wrapping 9 → 0), any other changed character flips once, the rest stay still. */
export function tickSteps(from: string, to: string): number[] {
  const pad = from.padStart(to.length, " ");
  const offset = pad.length - to.length;
  return [...to].map((ch, i) => {
    const was = pad[i + offset];
    if (was === ch) return 0;
    const a = Number(was), b = Number(ch);
    return /\d/.test(was) && /\d/.test(ch) ? (b - a + 10) % 10 : 1;
  });
}

/** The characters showing `frame` steps into a tick-over from `from` to `to` */
export function tickFrame(from: string, to: string, frame: number): string[] {
  const steps = tickSteps(from, to);
  const pad = from.padStart(to.length, " ");
  const offset = pad.length - to.length;
  return [...to].map((ch, i) => {
    if (frame >= steps[i]) return ch;
    const was = pad[i + offset];
    return /\d/.test(was) && /\d/.test(ch) ? String((Number(was) + frame) % 10) : was;
  });
}

const MAX_MS = 900;   // the whole tick-over stays under 1 s

/** A number that, when its value changes, ticks only the changed digits over through the numbers to the new value
 *  (split-flap style, under 1 s; 9 Dec). Nothing moves on first load, and nothing with reduced motion. */
export function FlipDigits({ value }: { value: string }) {
  const target = useRef(value);
  const [run, setRun] = useState<{ from: string; to: string; frame: number } | null>(null);

  useEffect(() => {
    if (value === target.current) return;
    const from = target.current;
    target.current = value;
    const longest = Math.max(0, ...tickSteps(from, value));
    if (prefersLessMotion() || longest === 0) { setRun(null); return; }
    const stepMs = Math.min(70, MAX_MS / longest);
    let frame = 0;
    setRun({ from, to: value, frame });
    const timer = window.setInterval(() => {
      frame += 1;
      if (frame >= longest) { window.clearInterval(timer); setRun(null); } else setRun({ from, to: value, frame });
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [value]);

  const chars = run && run.to === value ? tickFrame(run.from, value, run.frame) : [...value];
  const moving = run && run.to === value ? tickSteps(run.from, value).map((s) => run.frame < s) : [];
  return (
    <span className="k-digits">
      {chars.map((ch, i) => (
        // a new key on every step replays the short flap; a lone space in an inline-block would collapse ("6.64PC")
        <span key={moving[i] ? `${i}-${run!.frame}` : i} className={moving[i] ? "k-digit k-changed" : "k-digit"}>{ch === " " ? " " : ch}</span>
      ))}
    </span>
  );
}
