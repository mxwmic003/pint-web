import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ART_SIZE, decodeAt, decodeMs, doneAt, flapAt, FULL, KINDS, LINE, LINE_TEXT, lineAt, moveText, Opening, priceText,
  rowComplete, SHORT, type BoardRow, type Kind, type Layout,
} from "../lib/opening";
import { prefersLessMotion } from "./k/FlapText";
import glassArt from "../assets/opening/glass.svg";
import pintArt from "../assets/opening/pint.svg";
import signArt from "../assets/opening/sign.svg";
import tagArt from "../assets/opening/tag.svg";
import ticketArt from "../assets/opening/ticket.svg";
import crownArt from "../assets/opening/crown.svg";

// The signature opening (Design Standard §5.4; Michael's approved demo, 2 Jan 2027). The engine (timings, ring, springs,
// swing) is src/lib/opening.ts; this draws it. ONE requestAnimationFrame loop moves everything (pieces, cells, the line,
// the name, the glass), so the springs and swings are smooth at 60 or 120 fps. Tap anywhere or Escape skips to the
// filled board; Reduce Motion gets a fade with the board already filled. The drawings are separate files in
// src/assets/opening (an illustrator's set can replace them without code changes).

const ART: Record<Kind, string> = { pint: pintArt, sign: signArt, tag: tagArt, ticket: ticketArt, crown: crownArt };
const SEEN_KEY = "pt-opening-seen";
const BRAND = "PINT TRADER";
export const OPENING_SENTENCE = "Find the best-priced pint near you, rate it by pouring a glass, and trade pint prices for fun.";

function seenBefore(): boolean | null { try { return localStorage.getItem(SEEN_KEY) === "1"; } catch { return null; } }
function markSeen() { try { localStorage.setItem(SEEN_KEY, "1"); } catch { /* storage blocked: the short version next time too */ } }
function haptic(ms: number) {
  try { if ((navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive) navigator.vibrate?.(ms); } catch { /* none */ }
}

declare global { interface Window { __opening?: { seek: (ms: number) => void; length: () => number } } }

export function SignatureOpening({ rows, symbol, area, onBegin }: { rows: BoardRow[]; symbol: string; area: string; onBegin: () => void }) {
  const stage = useRef<HTMLElement>(null);
  const glass = useRef<HTMLDivElement>(null);
  const plus = useRef<HTMLButtonElement>(null);
  const line = useRef<HTMLHeadingElement>(null);
  const brand = useRef<HTMLDivElement>(null);
  const pieceEls = useRef<(HTMLImageElement | null)[]>([]);
  const raf = useRef(0);
  const [done, setDone] = useState(false);
  const [returning] = useState(() => seenBefore() === true);
  const [run, setRun] = useState(0);             // bumps to replay
  const [pieces, setPieces] = useState<{ kind: Kind; row: number }[]>([]);
  const finishRef = useRef<() => void>(() => {});

  const cell = (row: number, kind: Kind) => stage.current?.querySelector<HTMLElement>(`[data-cell="${row}:${kind}"]`) ?? null;

  /** Fill one cell as its piece lands: decode / flap / pop, drawn by the loop from `elapsed` */
  const drawCell = useCallback((row: number, kind: Kind, elapsed: number, full: boolean) => {
    const el = cell(row, kind); if (!el) return;
    const r = rows[row];
    const pop = Math.max(0, 1 - elapsed / 380);
    el.style.transform = pop > 0 ? `scale(${1 + 0.35 * pop * pop})` : "";
    el.style.filter = pop > 0 ? `brightness(${1 + 0.8 * pop})` : "";
    el.dataset.filled = "1";
    if (kind === "sign") {
      const nm = el.querySelector<HTMLElement>(".op-nm"), ar = el.querySelector<HTMLElement>(".op-ar");
      if (nm) nm.textContent = decodeAt(r.name, elapsed, decodeMs(full), row);
      if (ar) ar.textContent = r.area;
    } else if (kind === "tag") {
      const text = priceText(r.price, symbol);
      const shown = flapAt(text, elapsed, full ? 45 : 25);
      el.querySelectorAll<HTMLElement>(".op-ft").forEach((t, i) => { t.textContent = shown[i] ?? ""; });
    }
  }, [rows, symbol]);

  /** The end state: every cell filled, the pieces gone, the sentence and button showing */
  const fillAll = useCallback(() => {
    rows.forEach((r, row) => KINDS.forEach((kind) => {
      if (kind === "crown" && !r.crown) return;
      const el = cell(row, kind); if (!el) return;
      el.style.transform = ""; el.style.filter = ""; el.dataset.filled = "1";
      if (kind === "sign") { el.querySelector(".op-nm")!.textContent = r.name; el.querySelector(".op-ar")!.textContent = r.area; }
      if (kind === "tag") { const t = priceText(r.price, symbol); el.querySelectorAll<HTMLElement>(".op-ft").forEach((x, i) => { x.textContent = t[i] ?? ""; }); }
    }));
    if (line.current) line.current.innerHTML = `${LINE.before}<s>${LINE.struck}</s>${LINE.after}`;
    if (brand.current) brand.current.querySelectorAll<HTMLElement>(".op-ft").forEach((t, i) => { t.textContent = BRAND.replace(/ /g, "")[i] ?? ""; });
    pieceEls.current.forEach((p) => { if (p) p.style.opacity = "0"; });
    if (glass.current) glass.current.style.transform = "";
    if (plus.current) plus.current.style.transform = "";
  }, [rows, symbol]);

  // Clear the board before a run (cells empty again)
  const clearAll = () => {
    stage.current?.querySelectorAll<HTMLElement>("[data-cell]").forEach((el) => {
      delete el.dataset.filled; el.style.transform = ""; el.style.filter = "";
      el.querySelectorAll<HTMLElement>(".op-nm, .op-ar, .op-ft").forEach((t) => { t.textContent = ""; });
    });
  };

  const layout = (): Layout => {
    const s = stage.current!.getBoundingClientRect(), g = glass.current!.getBoundingClientRect(), p = plus.current!.getBoundingClientRect();
    const cells: Layout["cells"] = {};
    rows.forEach((_r, row) => KINDS.forEach((kind) => {
      const el = cell(row, kind); if (!el) return;
      const b = el.getBoundingClientRect();
      const w = kind === "sign" ? Math.min(b.width, 120) : Math.min(b.width, 60);
      cells[`${row}:${kind}`] = { x: b.left - s.left + w / 2, y: b.top - s.top + b.height / 2, h: b.height };
    }));
    return { width: s.width, height: s.height, glassWidth: g.width, plus: { x: p.left + p.width / 2 - s.left, y: p.top + p.height / 2 - s.top }, cells };
  };

  useEffect(() => {
    const full = run > 0 || !returning;
    const T = full ? FULL : SHORT;
    const record = /[?&]record=1/.test(location.search);
    const list = rows.flatMap((r, row) => KINDS.filter((k) => k !== "crown" || r.crown).map((kind) => ({ kind, row })));
    setPieces(list);
    setDone(false);
    clearAll();
    let finished = false;
    const finish = () => {
      if (finished) return; finished = true;
      cancelAnimationFrame(raf.current); fillAll(); setDone(true); markSeen();
    };
    finishRef.current = finish;

    if (prefersLessMotion()) {   // Reduce Motion: a simple fade, with the board already filled
      fillAll(); setDone(true); markSeen();
      stage.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: "ease-out" });
      return;
    }
    if (!full && line.current) line.current.innerHTML = `${LINE.before}<s>${LINE.struck}</s>${LINE.after}`;

    let sim: Opening | null = null;
    let end = Infinity;
    const rowsDone = new Set<number>();
    const draw = (ms: number) => {
      if (!sim) {                   // measure once the pieces are in the page
        sim = new Opening(rows, layout(), T);
      }
      const frames = sim.advance(ms);
      // the glass rises (first time), then the + pulses
      if (full && glass.current) { const k = Math.min(1, ms / 900), e = 1 - (1 - k) ** 3; glass.current.style.transform = `translateY(${(1 - e) * 30}%)`; }
      if (plus.current) {
        const p = ms - T.pulseAt, beat = p > 0 && p < 1100 ? Math.sin((p / 550) * Math.PI) : 0;
        plus.current.style.transform = beat > 0 ? `scale(${1 + 0.12 * beat})` : "";
        plus.current.style.boxShadow = p > 0 && p < 1100 ? `0 0 0 ${(p % 550) / 550 * 26}px rgba(255,184,28,${0.7 * (1 - (p % 550) / 550)})` : "";
      }
      // the name flips in
      if (brand.current) {
        const text = BRAND.replace(/ /g, "");
        const shown = flapAt(text, ms, 55);
        brand.current.querySelectorAll<HTMLElement>(".op-ft").forEach((t, i) => { t.textContent = shown[i] ?? ""; });
      }
      // the line types and edits itself
      if (full && line.current) {
        const l = lineAt(ms - T.lineAt), caret = l.done ? "" : '<span class="op-caret"></span>';
        line.current.innerHTML = l.struck ? `${LINE.before}<s>${LINE.struck}</s>${l.tail}${caret}` : `${l.head}${caret}`;
      }
      // the pieces: spring position, pendulum swing from the top edge, in front of or behind the glass
      frames.forEach(({ piece, pose, opacity }, i) => {
        const el = pieceEls.current[i]; if (!el) return;
        const { w, h } = ART_SIZE[piece.kind];
        el.style.opacity = String(opacity);
        el.style.zIndex = pose.stage === "flight" ? "6" : pose.front ? "4" : "1";
        el.style.transform = `translate(${piece.px - w / 2}px,${piece.py - h / 2}px) scale(${pose.scale}) rotate(${piece.ang}deg)`;
        if (piece.landedAt !== null) drawCell(piece.row, piece.kind, ms - piece.landedAt, full);
      });
      rows.forEach((_, r) => { if (!rowsDone.has(r) && rowComplete(sim!.pieces, r)) { rowsDone.add(r); haptic(6); } });
      if (sim.finished() && end === Infinity) end = doneAt(sim, full);
      if (ms >= end) finish();
    };

    if (record) {   // recordings jump frame by frame (design/concepts/opening/record.mjs)
      window.__opening = { seek: (ms) => { if (!finished) draw(ms); }, length: () => (full ? 11_000 : 3_000) };
      return () => { delete window.__opening; };
    }
    if (full) window.setTimeout(() => { if (!finished) haptic(10); }, T.pulseAt);
    const t0 = performance.now();
    const loop = (now: number) => { draw(now - t0); if (!finished) raf.current = requestAnimationFrame(loop); };
    raf.current = requestAnimationFrame(loop);
    const onResize = () => { if (sim) sim.L = layout(); };
    window.addEventListener("resize", onResize);
    return () => { cancelAnimationFrame(raf.current); window.removeEventListener("resize", onResize); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, rows]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") finishRef.current(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const title = `Cheapest near you · ${area}`.toUpperCase();
  const brandTiles = useMemo(() => [...BRAND], []);
  return (
    <section ref={stage} className={`opening${done ? " done" : ""}`} data-testid="opening" aria-label="Pint Trader opening"
             onClick={(e) => { if (!done && !(e.target as HTMLElement).closest("a,button")) finishRef.current(); }}>
      <div className="op-glow" aria-hidden="true" />
      <div className="op-brand" ref={brand} aria-label="Pint Trader" role="img">
        {brandTiles.map((c, i) => (c === " " ? <span key={i} className="op-sp" /> : <span key={i} className="op-ft" />))}
      </div>
      {!done && <button type="button" className="op-skip" onClick={() => finishRef.current()}>Skip</button>}
      <h1 className="op-line" ref={line} aria-label={LINE_TEXT} />
      <div className="op-board" role="table" aria-label={`${title}, sample prices`} data-testid="opening-board">
        <div className="op-bhead" role="row"><span role="columnheader">{title}</span><span className="op-sample">SAMPLE PRICES</span></div>
        {rows.map((r, row) => (
          <div className="op-row" role="row" key={row} data-testid="opening-row" aria-label={`${r.name}, ${r.area}, ${priceText(r.price, symbol)}, ${r.move >= 0 ? "up" : "down"} ${Math.abs(r.move).toFixed(1)}%${r.crown ? ", crowned" : ""}`}>
            <span className="op-cell op-ic" role="cell" data-cell={`${row}:pint`}><img src={pintArt} alt="" width={18} height={24} /></span>
            <span className="op-cell op-name" role="cell" data-cell={`${row}:sign`}><span className="op-nm" /><span className="op-ar" /></span>
            <span className="op-cell op-price" role="cell" data-cell={`${row}:tag`}>
              {[...priceText(r.price, symbol)].map((_, i) => <span key={i} className="op-ft" />)}
            </span>
            <span className={`op-cell op-move ${r.move >= 0 ? "up" : "down"}`} role="cell" data-cell={`${row}:ticket`}><span>{moveText(r.move)}</span></span>
            <span className="op-cell op-crown" role="cell" data-cell={r.crown ? `${row}:crown` : undefined}>{r.crown && <img src={crownArt} alt="" width={20} height={16} />}</span>
          </div>
        ))}
      </div>
      <div className="op-after">
        <p className="op-sub">{OPENING_SENTENCE}</p>
        <button type="button" className="op-begin" data-testid="opening-begin" tabIndex={done ? 0 : -1} onClick={onBegin}>{returning ? "Continue" : "Let’s begin"}</button>
      </div>
      <div className="op-glass" ref={glass} aria-hidden="true">
        <img src={glassArt} alt="" width={220} height={300} />
        <button type="button" ref={plus} className="op-plus" aria-label="Replay the opening" tabIndex={-1}
                onClick={(e) => { e.stopPropagation(); if (done) setRun((n) => n + 1); }}>
          <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
        </button>
      </div>
      <div className="op-pieces" aria-hidden="true">
        {pieces.map((p, i) => (
          <img key={`${run}-${i}`} ref={(el) => { pieceEls.current[i] = el; }} className="op-piece" src={ART[p.kind]} alt=""
               width={ART_SIZE[p.kind].w} height={ART_SIZE[p.kind].h} />
        ))}
      </div>
    </section>
  );
}
