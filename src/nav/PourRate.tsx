import { useEffect, useRef, useState } from "react";
import { LIVE_SQL } from "../config";
import { useGlide } from "../lib/glide";

// Pour to rate (NAV_PROTO.md, phase 1): slide a finger up the glass; the beer level is the score, 1–10 on the glass
// (Michael 16 Dec: 1 = undrinkable, 10 = perfect; the lowest pour counts as 1). The server stays 0–10, so no SQL; an old
// 0 shows as 1 here and only changes if you save. The number rises beside the glass. The plain way, always there: the
// glass is a slider for VoiceOver and the keyboard (arrow keys, Home/End), plus − and + buttons. Reduced motion: the
// beer jumps to its level, no pouring. Haptics are app-only (Michael 16 Dec). Freshness (the foam) waits for its SQL.
// Saving (Michael 17 Dec; wording from Chat 2's inbox 01:45, the same on the app): no Save button. Lifting your finger
// off the glass saves at once; the keyboard, VoiceOver, − / + and the head (Flat / OK / Fresh) save about 1 s after the
// last change (one call). Then "Saved 7/10 · Undo" ("Saved 7/10 (unverified)" with no proof of a visit) shows for 5 s
// (longer while Undo has focus or the pointer is on it), and screen readers hear "Saved, 7 out of 10". Undo puts back
// the rating from before ("Undone, back to 7 out of 10"), or removes a new one ("Undone, rating removed"). Picking a
// drink saves nothing until you change something. Closing the sheet or going Back saves at once anything still waiting.
export const POUR_SAVE_MS = 0, KEYS_SAVE_MS = 1000, UNDO_MS = 5000;
export const FRESHNESS = ["Flat", "OK", "Fresh"] as const;   // 45a: 0 = flat, 1 = OK, 2 = fresh (higher is fresher)
const H = 220, TOP = 24, BOTTOM = 206, FOAM = [6, 14, 24], SPAN = BOTTOM - TOP - 26;

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const MIN = 1, MAX = 10;
const clamp = (n: number) => Math.min(MAX, Math.max(MIN, n));

export interface Poured { score: number; freshness: number | null }

export function PourRate({ onSave, onUndo, initial, initialFreshness = null, unverified = false }: {
  /** saves to the server; throws with a message the person can read */
  onSave: (r: Poured) => Promise<void>;
  /** puts back what was there before (null = there was no rating: remove it) */
  onUndo: (before: Poured | null) => Promise<void>;
  initial?: number | null; initialFreshness?: number | null;
  /** no proof of a visit (26a): the line says "(unverified)" */
  unverified?: boolean;
}) {
  const glide = useGlide<HTMLDivElement>();   // the segmented pill glides (Standard §5.1 #4)
  const [score, setScore] = useState<number | null>(initial == null ? null : clamp(initial));
  const [fresh, setFresh] = useState<number | null>(initialFreshness);   // not chosen until you drag the foam or tap one
  // what the server has now, and what Undo would put back
  const confirmed = useRef<Poured | null>(initial == null ? null : { score: initial, freshness: initialFreshness });
  const undoTo = useRef<Poured | null>(null);
  const [saved, setSaved] = useState<number | null>(null);        // the score in "Saved 7/10 · Undo", while it shows
  const [said, setSaid] = useState("");                           // what screen readers hear
  const [problem, setProblem] = useState<string | null>(null);
  const changedBy = useRef<"pour" | "keys" | null>(null);         // null = not a change to save (first show, Undo)
  const mode = useRef<"pour" | "foam" | null>(null);                // a finger on the glass
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pending = useRef<Poured | null>(null);
  const holdBar = useRef(false);                                  // Undo has focus or the pointer: keep the bar
  const live = useRef({ onSave, onUndo }); live.current = { onSave, onUndo };

  const hideSoon = () => { clearTimeout(hideTimer.current); hideTimer.current = setTimeout(() => { if (!holdBar.current) setSaved(null); }, UNDO_MS); };
  const save = async (p: Poured) => {
    if (confirmed.current && confirmed.current.score === p.score && confirmed.current.freshness === p.freshness) return;
    const before = confirmed.current;
    setProblem(null);
    try {
      await live.current.onSave(p);
      if (!barShowing.current) undoTo.current = before;   // Undo goes back past every save while the bar shows
      confirmed.current = p;
      barShowing.current = true;
      setSaved(p.score); setSaid(`Saved, ${p.score} out of 10`); hideSoon();
    } catch (e) { setProblem(e instanceof Error ? e.message : String(e)); }
  };
  const barShowing = useRef(false);
  useEffect(() => { if (saved == null) barShowing.current = false; }, [saved]);
  // one save at a time, in order, so a quick second pour can't be overtaken by the first one's answer
  const queue = useRef<Promise<void>>(Promise.resolve());
  const flush = () => {
    clearTimeout(saveTimer.current); const p = pending.current; pending.current = null;
    if (p) queue.current = queue.current.then(() => save(p));
  };
  const flushRef = useRef(flush); flushRef.current = flush;
  useEffect(() => () => { flushRef.current(); clearTimeout(hideTimer.current); }, []);   // Back or Close: save now

  useEffect(() => {
    const by = changedBy.current; changedBy.current = null;
    if (!by || score == null || mode.current) return;   // mid-pour: wait for the finger to lift
    pending.current = { score, freshness: LIVE_SQL.freshness ? fresh : null };
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, by === "pour" ? POUR_SAVE_MS : KEYS_SAVE_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [score, fresh]);

  const undo = async () => {
    clearTimeout(saveTimer.current); pending.current = null;
    await queue.current;   // let any save already on its way finish first
    const to = undoTo.current;
    setProblem(null);
    try {
      await live.current.onUndo(to);
      confirmed.current = to;
      changedBy.current = null;
      setScore(to?.score == null ? null : clamp(to.score)); setFresh(to?.freshness ?? null);
      setSaved(null); holdBar.current = false;
      setSaid(to ? `Undone, back to ${clamp(to.score)} out of 10` : "Undone, rating removed");
    } catch (e) { setProblem(e instanceof Error ? e.message : String(e)); }
  };
  const keys = (f: (s: number | null) => number | null) => { changedBy.current = "keys"; setScore(f); };
  const lifted = () => {
    changedBy.current = null;
    if (score == null) return;
    pending.current = { score, freshness: LIVE_SQL.freshness ? fresh : null };
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, POUR_SAVE_MS);
  };
  const [still] = useState(reduced);
  const withFoam = LIVE_SQL.freshness;
  const level = score ?? 0;
  const beerTop = BOTTOM - (SPAN * level) / 10;
  const svgBox = (e: React.PointerEvent) => (e.currentTarget as HTMLElement).querySelector("svg")!.getBoundingClientRect();
  const yOf = (e: React.PointerEvent) => { const r = svgBox(e); return ((e.clientY - r.top) / r.height) * H; };
  const pour = (y: number) => { changedBy.current = "pour"; setScore(clamp(Math.round(((BOTTOM - y) / SPAN) * 10))); };
  const foam = (y: number) => { changedBy.current = "pour"; const above = beerTop - y; setFresh(above > 20 ? 2 : above > 8 ? 1 : 0); };

  return (
    <div className="pour" data-still={still ? "1" : undefined}>
      <div className="pour-row">
        <button type="button" className="pour-step secondary" aria-label="Lower score" onClick={() => keys((s) => clamp((s ?? MIN + 1) - 1))}>−</button>
        <div
          className="pour-glass"
          role="slider" tabIndex={0} aria-label="Score, 1 to 10" aria-valuemin={MIN} aria-valuemax={MAX}
          aria-valuenow={score ?? undefined} aria-valuetext={score == null ? "Not rated yet" : `${score} out of 10`}
          data-testid="pour-glass"
          onKeyDown={(e) => {
            const k = e.key;
            if (k === "ArrowUp" || k === "ArrowRight") keys((s) => clamp((s ?? MIN - 1) + 1));
            else if (k === "ArrowDown" || k === "ArrowLeft") keys((s) => clamp((s ?? MIN + 1) - 1));
            else if (k === "Home") keys(() => MIN);
            else if (k === "End") keys(() => MAX);
            else return;
            e.preventDefault();
          }}
          onPointerDown={(e) => {
            (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
            clearTimeout(saveTimer.current);   // a new pour: wait until this finger lifts
            const y = yOf(e);
            mode.current = withFoam && score != null && y < beerTop + 4 && y > beerTop - 34 ? "foam" : "pour";
            if (mode.current === "pour") pour(y); else foam(y);
          }}
          onPointerMove={(e) => { if (!mode.current) return; const y = yOf(e); if (mode.current === "pour") pour(y); else foam(y); }}
          onPointerUp={() => { mode.current = null; lifted(); }}
          onPointerCancel={() => { mode.current = null; lifted(); }}
        >
          <svg viewBox={`0 0 140 ${H}`} width="140" height={H} aria-hidden="true">
            <defs>
              <clipPath id="pour-clip"><path d="M18 14 L122 14 L110 206 Q109 212 103 212 L37 212 Q31 212 30 206 Z" /></clipPath>
              <linearGradient id="pour-beer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFB81C" /><stop offset="1" stopColor="#C46A0A" /></linearGradient>
            </defs>
            <g clipPath="url(#pour-clip)">
              <rect className="pour-beer" x="0" y={score ? beerTop : BOTTOM + 8} width="140" height={H} fill="url(#pour-beer)" />
              {!!score && <rect className="pour-foam" x="0" y={beerTop - (withFoam ? FOAM[fresh ?? 1] : 10)} width="140" height={(withFoam ? FOAM[fresh ?? 1] : 10) + 1} fill="#FFF6E0" />}
            </g>
            <path d="M18 14 L122 14 L110 206 Q109 212 103 212 L37 212 Q31 212 30 206 Z" fill="none" stroke="currentColor" strokeWidth="3" opacity=".8" />
          </svg>
          <span className="pour-number" style={{ top: `${(Math.min(beerTop, BOTTOM - 20) / H) * 100}%` }} aria-hidden="true" data-testid="pour-number">{score ?? "–"}</span>
        </div>
        <button type="button" className="pour-step secondary" aria-label="Raise score" onClick={() => keys((s) => clamp((s ?? MIN - 1) + 1))}>+</button>
      </div>
      <p className="muted small pour-help">Slide up the glass (or − and +): 1 = undrinkable, 10 = perfect. It saves as you go, and you can undo.</p>
      {withFoam && (
        <div ref={glide} className="segmented pour-fresh glide" role="radiogroup" aria-label="Freshness">
          {FRESHNESS.map((f, i) => (
            <button key={f} type="button" role="radio" aria-checked={fresh === i} className={fresh === i ? "on" : ""} onClick={() => { changedBy.current = "keys"; setFresh(i); }}>{f}</button>
          ))}
        </div>
      )}
      <div className="pour-saved-row">
        {saved != null ? (
          <div className="pour-saved" data-testid="pour-saved"
            onPointerEnter={() => { holdBar.current = true; }} onPointerLeave={() => { holdBar.current = false; hideSoon(); }}>
            <span aria-hidden="true">Saved {saved}/10{unverified ? " (unverified)" : ""} ·</span>
            <button type="button" className="link" onClick={undo}
              onFocus={() => { holdBar.current = true; }} onBlur={() => { holdBar.current = false; hideSoon(); }}>Undo</button>
          </div>
        ) : null}
      </div>
      <p className="visually-hidden" role="status" data-testid="pour-said">{said}</p>
      {problem && <p className="error" role="alert">{problem}</p>}
    </div>
  );
}
