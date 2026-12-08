import { useEffect, useState } from "react";

/** The split-flap name (Design K): each letter a tile that flips once when it appears, 80 ms apart. Screen readers
 *  get the plain words; the tiles are hidden from them. No flipping with reduced motion. */
export function FlapText({ text, rows, size = "lg" }: { text: string; rows?: string[]; size?: "lg" | "sm" }) {
  const [flip, setFlip] = useState(true);
  useEffect(() => { const t = window.setTimeout(() => setFlip(false), 80 * text.length + 700); return () => window.clearTimeout(t); }, [text]);
  const lines = (rows ?? [text]).map((l) => l.toUpperCase());
  let i = 0;
  return (
    <span className={`k-flap k-flap-${size}${flip ? " k-flipping" : ""}`} style={{ flexDirection: rows ? "column" : "row" }}>
      <span className="visually-hidden">{text}</span>
      {lines.map((line, r) => (
        <span key={r} className="k-flap-row" aria-hidden="true">
          {[...line].map((ch, j) => (
            <span key={j} className={`k-tile${ch === " " ? " k-space" : ""}`} style={{ ["--i" as string]: i++ }}>{ch === " " ? "" : ch}</span>
          ))}
        </span>
      ))}
    </span>
  );
}
