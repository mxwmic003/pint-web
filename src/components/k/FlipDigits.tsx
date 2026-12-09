import { useRef } from "react";

/** A number whose changed characters flip (split-flap style, under 300 ms) when the value changes. Only the
 *  characters that differ from last time (lined up from the right) flip; the rest stay still. No flip with reduced motion. */
export function FlipDigits({ value }: { value: string }) {
  const last = useRef(value);
  const prev = last.current;
  const turn = useRef(0);
  if (prev !== value) { turn.current++; last.current = value; }
  const pad = prev.padStart(value.length, " ");
  const offset = pad.length - value.length;
  return (
    <span className="k-digits">
      {[...value].map((ch, i) => {
        const changed = prev !== value && pad[i + offset] !== ch;
        return <span key={changed ? `${i}-${turn.current}` : i} className={changed ? "k-digit k-changed" : "k-digit"}>{ch === " " ? "\u00A0" : ch}</span>;   // a space alone in an inline-block would collapse ("6.64PC")
      })}
    </span>
  );
}
