import { useRef, useState } from "react";
import { LIVE_SQL } from "../config";

// Pour to rate (NAV_PROTO.md, phase 1): slide a finger up the glass; the beer level is the score, 1–10 on the glass
// (Michael 16 Dec: 1 = undrinkable, 10 = perfect; the lowest pour counts as 1). The server stays 0–10, so no SQL; an old
// 0 shows as 1 here and only changes if you save. The number rises beside the glass. The plain way, always there: the
// glass is a slider for VoiceOver and the keyboard (arrow keys, Home/End), plus − and + buttons. Reduced motion: the
// beer jumps to its level, no pouring. Haptics are app-only (Michael 16 Dec). Freshness (the foam) waits for its SQL.
export const FRESHNESS = ["Flat", "OK", "Fresh"] as const;   // 45a: 0 = flat, 1 = OK, 2 = fresh (higher is fresher)
const H = 220, TOP = 24, BOTTOM = 206, FOAM = [6, 14, 24], SPAN = BOTTOM - TOP - 26;

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const MIN = 1, MAX = 10;
const clamp = (n: number) => Math.min(MAX, Math.max(MIN, n));

export interface Poured { score: number; freshness: number | null }

export function PourRate({ onSave, initial, saving = false, label = "Save" }: {
  onSave: (r: Poured) => void; initial?: number | null; saving?: boolean; label?: string;
}) {
  const [score, setScore] = useState<number | null>(initial == null ? null : clamp(initial));
  const [fresh, setFresh] = useState<number | null>(null);   // not chosen until you drag the foam or tap one
  const [still] = useState(reduced);
  const withFoam = LIVE_SQL.freshness;
  const mode = useRef<"pour" | "foam" | null>(null);
  const level = score ?? 0;
  const beerTop = BOTTOM - (SPAN * level) / 10;
  const svgBox = (e: React.PointerEvent) => (e.currentTarget as HTMLElement).querySelector("svg")!.getBoundingClientRect();
  const yOf = (e: React.PointerEvent) => { const r = svgBox(e); return ((e.clientY - r.top) / r.height) * H; };
  const pour = (y: number) => setScore(clamp(Math.round(((BOTTOM - y) / SPAN) * 10)));
  const foam = (y: number) => { const above = beerTop - y; setFresh(above > 20 ? 2 : above > 8 ? 1 : 0); };

  return (
    <div className="pour" data-still={still ? "1" : undefined}>
      <div className="pour-row">
        <button type="button" className="pour-step secondary" aria-label="Lower score" onClick={() => setScore((s) => clamp((s ?? MIN + 1) - 1))}>−</button>
        <div
          className="pour-glass"
          role="slider" tabIndex={0} aria-label="Score, 1 to 10" aria-valuemin={MIN} aria-valuemax={MAX}
          aria-valuenow={score ?? undefined} aria-valuetext={score == null ? "Not rated yet" : `${score} out of 10`}
          data-testid="pour-glass"
          onKeyDown={(e) => {
            const k = e.key;
            if (k === "ArrowUp" || k === "ArrowRight") setScore((s) => clamp((s ?? MIN - 1) + 1));
            else if (k === "ArrowDown" || k === "ArrowLeft") setScore((s) => clamp((s ?? MIN + 1) - 1));
            else if (k === "Home") setScore(MIN);
            else if (k === "End") setScore(MAX);
            else return;
            e.preventDefault();
          }}
          onPointerDown={(e) => {
            (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
            const y = yOf(e);
            mode.current = withFoam && score != null && y < beerTop + 4 && y > beerTop - 34 ? "foam" : "pour";
            if (mode.current === "pour") pour(y); else foam(y);
          }}
          onPointerMove={(e) => { if (!mode.current) return; const y = yOf(e); if (mode.current === "pour") pour(y); else foam(y); }}
          onPointerUp={() => { mode.current = null; }}
          onPointerCancel={() => { mode.current = null; }}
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
        <button type="button" className="pour-step secondary" aria-label="Raise score" onClick={() => setScore((s) => clamp((s ?? MIN - 1) + 1))}>+</button>
      </div>
      <p className="muted small pour-help">Slide up the glass to pour your score: 1 = undrinkable, 10 = perfect.{withFoam && " Drag the foam to say how fresh it was."}</p>
      {withFoam && (
        <div className="segmented pour-fresh" role="radiogroup" aria-label="Freshness">
          {FRESHNESS.map((f, i) => (
            <button key={f} type="button" role="radio" aria-checked={fresh === i} className={fresh === i ? "on" : ""} onClick={() => setFresh(i)}>{f}</button>
          ))}
        </div>
      )}
      <button type="button" className="primary" disabled={score == null || saving} data-testid="pour-save" onClick={() => score != null && onSave({ score, freshness: withFoam ? fresh : null })}>
        {saving ? "Saving…" : score == null ? "Pour a score first" : `${label} ${score}/10${withFoam && fresh != null ? ` · ${FRESHNESS[fresh]}` : ""}`}
      </button>
    </div>
  );
}
