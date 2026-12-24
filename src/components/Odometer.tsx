// Number odometer (Enzula Design Standard §5.1 #12; the app's KOdometer): when a balance, points or a count changes,
// each digit rolls to its new value with the expressive spring, so the change is seen, not just swapped. The real text
// stays in the page (invisible), so screen readers, copy and tests read the number as it is; the rolling digits are a
// picture over it. The first show doesn't roll (only changes do). Reduce Motion: the new number at once. The Market's
// split-flap prices are their own thing (FlapText) and stay as they are.
import { useEffect, useRef, useState } from "react";

export function Odometer({ text, testid, className }: { text: string; testid?: string; className?: string }) {
  const [ready, setReady] = useState(false);   // after the first paint: changes from now on roll
  const first = useRef(true);
  useEffect(() => {
    if (!first.current) return;
    first.current = false;
    const f = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(f);
  }, []);
  // line the characters up from the right, so 99 → 100 rolls the units and tens, and a new hundreds digit appears
  const chars = [...text];
  return (
    <span className={`odo${className ? ` ${className}` : ""}`} data-ready={ready ? "1" : undefined}>
      <span className="odo-text" data-testid={testid}>{text}</span>
      <span className="odo-roll" aria-hidden="true">
        {chars.map((c, i) => {
          const key = chars.length - i;   // place from the right
          return /\d/.test(c)
            ? <span key={`d${key}`} className="odo-col" style={{ "--d": Number(c) } as React.CSSProperties} />
            : <span key={`c${key}${c}`} className="odo-char" data-c={c} />;   // drawn by CSS, so the page's text is the number once
        })}
      </span>
    </span>
  );
}
