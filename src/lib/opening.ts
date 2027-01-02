// The signature opening (Enzula Design Standard §5.4, with §5.1 #12 odometer / split-flap and #13 text decode), as in
// Michael's approved demo (2 Jan 2027): the board's pieces sprout out of the glass, orbit it on a flattened ring
// (front half in front of the glass and bigger, back half behind and smaller), dangle on springs and swing like
// pendulums, then fly one at a time to their own cell on "Cheapest near you", which fills in as each one lands.
//
// This file is the engine only (no React, no DOM), so it can be tested and so the iPhone app can match it number for
// number. Everything is worked out from the elapsed time with a fixed 1/120 s physics step, so the animation is the
// same at 60 or 120 fps, and a recording can jump to any moment.

export type Kind = "pint" | "sign" | "tag" | "ticket" | "crown";

/** One row of the board. `move` is the price's move in percent (+ up, − down) */
export interface BoardRow { name: string; area: string; price: number; move: number; crown: boolean }

/** Labelled sample rows (the board says SAMPLE PRICES): a first visitor has no data of their own yet (§5.4 item 8) */
export const SAMPLE_ROWS: Record<string, BoardRow[]> = {
  london: [
    { name: "The Crown", area: "Borough", price: 4.95, move: 0.4, crown: true },
    { name: "The Lamplighter", area: "Southwark", price: 5.2, move: -1.2, crown: false },
    { name: "Fireman’s Arms", area: "Waterloo", price: 5.4, move: 0.8, crown: true },
    { name: "The Anchor", area: "Bankside", price: 5.75, move: -0.3, crown: false },
    { name: "The Wells", area: "Bankside", price: 6.1, move: 1.9, crown: true },
  ],
  "cape-town": [
    { name: "Fireman’s Arms", area: "City Centre", price: 45, move: 0.5, crown: true },
    { name: "Woodcutters", area: "Gardens", price: 48, move: -0.6, crown: false },
    { name: "The Village Idiot", area: "De Waterkant", price: 52, move: 0.7, crown: true },
    { name: "Striped Horse", area: "Green Point", price: 58, move: -0.5, crown: false },
    { name: "The Harbour Tap", area: "V&A", price: 62, move: 1.3, crown: true },
  ],
};
export const sampleRows = (cityId: string): BoardRow[] => SAMPLE_ROWS[cityId] ?? SAMPLE_ROWS.london;

/** The piece order within a row (left to right on the board) */
export const KINDS: Kind[] = ["pint", "sign", "tag", "ticket", "crown"];
/** Each piece's drawing size in px (the SVG files in src/assets/opening) */
export const ART_SIZE: Record<Kind, { w: number; h: number }> = {
  pint: { w: 54, h: 72 }, sign: { w: 70, h: 74 }, tag: { w: 76, h: 40 }, ticket: { w: 74, h: 44 }, crown: { w: 52, h: 40 },
};

/** The timings, in ms. The iPhone app uses the same numbers (posted to Chat 2) so both feel identical. */
export interface Timing {
  pulseAt: number; sproutAt: number; sproutMs: number; sproutStagger: number; orbitMs: number; turns: number;
  populateStagger: number; flightMs: number; fadeMs: number; settleMax: number; lineAt: number; doneHold: number;
}
export const FULL: Timing = {
  pulseAt: 900,        // the glass has risen and the + pulses (light haptic in the app)
  sproutAt: 2000,      // the pieces leave the glass...
  sproutMs: 1150,      // ...in a high arc, each growing from 25 %
  sproutStagger: 30,   // ~30 ms apart
  orbitMs: 3450,       // 1.5 turns over ~3.5 s, ease-in-out
  turns: 1.5,
  populateStagger: 45, // then one at a time, ~45 ms apart, row by row
  flightMs: 850,       // a gentle arc up to the piece's own cell
  fadeMs: 220,         // it wobbles, settles and fades as the cell fills
  settleMax: 1200,     // the longest a landing piece may take to settle before it's called landed
  lineAt: 600,         // "Your ~~round~~ pint, priced live." starts typing
  doneHold: 1000,      // after the last cell fills, the sentence and "Let's begin" come in
};
/** Later visits (§5.4 item 5: 2–3 s): no orbit, straight from the glass to the board */
export const SHORT: Timing = {
  pulseAt: 0, sproutAt: 0, sproutMs: 600, sproutStagger: 15, orbitMs: 0, turns: 0,
  populateStagger: 30, flightMs: 700, fadeMs: 180, settleMax: 600, lineAt: 0, doneHold: 250,
};

/** Springs (the pieces lag and overshoot a little, as if hanging) and the pendulum swing */
export const SPRING = { orbit: { k: 95, c: 11 }, landing: { k: 170, c: 16 } };
export const SWING = { maxDeg: 38, pivot: 0.08, k: 60, c: 7, perSpeed: 0.06 };
export const BOB_PX = 5;
export const MIN_SCALE = 0.68;
export const STEP = 1 / 120;

/** The line that edits itself as it types (§5.4 item 3) */
export const LINE = { before: "Your ", struck: "round", after: " pint, priced live.", typeMs: 90, afterMs: 70, pauseMs: 700 };
export const LINE_TEXT = "Your round pint, priced live.";   // what's read out (the struck word stays visible, muted)
/** What the line shows at time `ms` after it starts: typed part, whether "round" is struck, the rest, caret on */
export function lineAt(ms: number): { head: string; struck: boolean; tail: string; done: boolean } {
  const first = LINE.before + LINE.struck;
  const n1 = Math.floor(ms / LINE.typeMs);
  if (n1 < first.length) return { head: first.slice(0, Math.max(0, n1)), struck: false, tail: "", done: false };
  const t1 = first.length * LINE.typeMs + LINE.pauseMs;
  if (ms < t1) return { head: first, struck: false, tail: "", done: false };
  const t2 = t1 + LINE.pauseMs;
  if (ms < t2) return { head: first, struck: true, tail: "", done: false };
  const n2 = Math.floor((ms - t2) / LINE.afterMs);
  return { head: first, struck: true, tail: LINE.after.slice(0, n2), done: n2 >= LINE.after.length };
}
export const lineMs = () => (LINE.before + LINE.struck).length * LINE.typeMs + 2 * LINE.pauseMs + LINE.after.length * LINE.afterMs;

/** Where things are on screen, measured from the page (px, relative to the opening's stage) */
export interface Layout {
  width: number; height: number;
  glassWidth: number;
  plus: { x: number; y: number };                           // the + on the glass rim: where the pieces come from
  cells: Record<string, { x: number; y: number; h: number }>; // "row:kind" → the cell's centre and height
}

export interface Ring { cx: number; cy: number; rx: number; ry: number; scale: number; lift: number }
/** The flattened ring around the glass, kept on screen; the pieces shrink on narrow screens (never below 68 %) */
export function ringFor(L: Layout): Ring {
  const scale = Math.max(MIN_SCALE, Math.min(1, L.glassWidth / 300, L.width / 430));
  const halfW = (76 / 2) * scale * 1.05, halfH = (74 / 2) * scale * 1.05;   // the biggest piece, front (×1.04) + a little
  const cx = L.plus.x, cy = L.plus.y + L.glassWidth * 0.12;                 // just below the + on the rim
  let rx = L.glassWidth * 0.85;
  rx = Math.min(rx, cx - halfW - 6, L.width - cx - halfW - 6);
  let ry = rx * 0.38;
  ry = Math.min(ry, L.height - cy - halfH - 6, cy - halfH - 6);
  return { cx, cy, rx: Math.max(0, rx), ry: Math.max(0, ry), scale, lift: L.glassWidth * 0.6 };
}

export interface Piece {
  kind: Kind; row: number; index: number; order: number;
  theta: number; phase: number;
  // physics state
  px: number; py: number; vx: number; vy: number; ang: number; av: number;
  landedAt: number | null;   // ms when it reached its cell (the cell fills then)
}
/** The pieces for these rows: each row sends a pint, sign, tag and ticket, and a crown when the pub has one */
export function piecesFor(rows: BoardRow[]): Piece[] {
  const out: Piece[] = [];
  rows.forEach((r, row) => KINDS.forEach((kind) => {
    if (kind === "crown" && !r.crown) return;
    out.push({ kind, row, index: 0, order: 0, theta: 0, phase: 0, px: 0, py: 0, vx: 0, vy: 0, ang: 0, av: 0, landedAt: null });
  }));
  // around the ring, rows are mixed so each row's pieces sit apart; landing order is row by row, left to right
  const n = out.length;
  out.forEach((p, i) => { p.order = i; p.index = (i * 7) % n; p.theta = (p.index / n) * Math.PI * 2; p.phase = ((i * 2.399) % (Math.PI * 2)); });
  return out;
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const sine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** When the orbit ends and the pieces start leaving for the board */
export const orbitEnd = (T: Timing) => T.sproutAt + T.sproutMs + T.orbitMs;
/** When a piece leaves for its cell: in landing order after the orbit, and never before its own sprout has finished */
export const flightStart = (T: Timing, p: Piece) =>
  Math.max(orbitEnd(T) + p.order * T.populateStagger, T.sproutAt + p.index * T.sproutStagger + T.sproutMs);

export interface Pose { x: number; y: number; scale: number; front: boolean; stage: "hidden" | "sprout" | "orbit" | "flight" }
/** Where a piece is heading at `ms` (before the spring), its size, and which side of the glass it's on */
export function target(ms: number, p: Piece, R: Ring, L: Layout, T: Timing): Pose {
  const at = T.sproutAt + p.index * T.sproutStagger;
  const o0 = T.sproutAt + T.sproutMs, o1 = orbitEnd(T);
  const turn = T.turns * Math.PI * 2;
  const a = ms < o0 || T.orbitMs === 0 ? 0 : ms > o1 ? turn : sine((ms - o0) / T.orbitMs) * turn;
  const ringAt = (ang: number) => ({ x: R.cx + Math.cos(p.theta + ang) * R.rx, y: R.cy + Math.sin(p.theta + ang) * R.ry, z: Math.sin(p.theta + ang) });
  if (ms < at) return { x: L.plus.x, y: L.plus.y, scale: 0.25 * R.scale, front: false, stage: "hidden" };
  const fs = flightStart(T, p);
  if (ms < at + T.sproutMs) {
    const k = clamp((ms - at) / T.sproutMs, 0, 1), e = easeOut(k), r = ringAt(a);
    return { x: L.plus.x + (r.x - L.plus.x) * e, y: L.plus.y + (r.y - L.plus.y) * e - Math.sin(k * Math.PI) * R.lift,
             scale: (0.25 + 0.75 * e) * (0.78 + 0.26 * r.z * e) * R.scale, front: k > 0.5 && r.z > 0, stage: "sprout" };
  }
  if (ms < fs) {
    const r = ringAt(a);
    return { x: r.x, y: r.y + Math.sin(ms / 1000 * 2.6 + p.phase) * BOB_PX, scale: (0.78 + 0.26 * r.z) * R.scale, front: r.z > 0, stage: "orbit" };
  }
  const cell = L.cells[`${p.row}:${p.kind}`];
  const from = ringAt(turn), end = cell ?? { x: from.x, y: from.y, h: 24 };
  const k = clamp((ms - fs) / T.flightMs, 0, 1), e = easeInOut(k);
  const art = ART_SIZE[p.kind];
  const landScale = clamp(((end.h || 24) / art.h) * 1.1, 0.28, 0.6);
  const startScale = (0.78 + 0.26 * from.z) * R.scale;
  return { x: from.x + (end.x - from.x) * e, y: from.y + (end.y - from.y) * e - Math.sin(e * Math.PI) * 40,
           scale: startScale + (landScale - startScale) * e, front: true, stage: "flight" };
}

/** One physics step: the piece follows its target through a spring, and swings from its top edge */
export function step(p: Piece, tx: number, ty: number, landing: boolean, dt = STEP): void {
  const { k, c } = landing ? SPRING.landing : SPRING.orbit;
  p.vx += ((tx - p.px) * k - p.vx * c) * dt;
  p.vy += ((ty - p.py) * k - p.vy * c) * dt;
  p.px += p.vx * dt; p.py += p.vy * dt;
  const tilt = clamp(-p.vx * SWING.perSpeed, -SWING.maxDeg, SWING.maxDeg);   // leans against its sideways speed
  p.av += ((tilt - p.ang) * SWING.k - p.av * SWING.c) * dt;
  p.ang = clamp(p.ang + p.av * dt, -SWING.maxDeg, SWING.maxDeg);
}

export interface Frame { piece: Piece; pose: Pose; opacity: number }
/** The simulation: advance to `ms` (always forwards, in fixed steps), then say how each piece should be drawn */
export class Opening {
  readonly pieces: Piece[];
  private t = 0;            // ms simulated so far
  private started = false;
  constructor(readonly rows: BoardRow[], public L: Layout, readonly T: Timing) { this.pieces = piecesFor(rows); }
  get ring() { return ringFor(this.L); }

  /** When the last piece is due to have landed (the real landing can be a little earlier) */
  lastFlightEnd(): number { return this.pieces.reduce((m, p) => Math.max(m, flightStart(this.T, p) + this.T.flightMs), 0); }

  advance(ms: number): Frame[] {
    const R = this.ring;
    if (!this.started) { this.pieces.forEach((p) => { p.px = this.L.plus.x; p.py = this.L.plus.y; }); this.started = true; }
    const stepMs = STEP * 1000;
    while (this.t + stepMs <= ms) {   // whole steps only, so 60 and 120 fps give the same motion
      this.t += stepMs;
      for (const p of this.pieces) {
        if (p.landedAt !== null) continue;
        const pose = target(this.t, p, R, this.L, this.T);
        if (pose.stage === "hidden") { p.px = pose.x; p.py = pose.y; continue; }
        step(p, pose.x, pose.y, pose.stage === "flight");
        if (pose.stage === "flight") {
          const end = flightStart(this.T, p) + this.T.flightMs;
          const close = Math.hypot(p.px - pose.x, p.py - pose.y) < 3 && Math.hypot(p.vx, p.vy) < 60;
          if (this.t >= end && (close || this.t >= end + this.T.settleMax)) p.landedAt = this.t;
        }
      }
    }
    return this.pieces.map((p) => {
      const pose = target(this.t, p, R, this.L, this.T);
      const opacity = pose.stage === "hidden" ? 0 : p.landedAt === null ? 1 : clamp(1 - (this.t - p.landedAt) / this.T.fadeMs, 0, 1);
      return { piece: p, pose, opacity };
    });
  }

  /** True once every piece has landed and faded */
  finished(): boolean { return this.pieces.every((p) => p.landedAt !== null && this.t - p.landedAt >= this.T.fadeMs); }
}

/** A row is complete (light haptic in the app) when all of its pieces have landed */
export function rowComplete(pieces: Piece[], row: number): boolean { return pieces.filter((p) => p.row === row).every((p) => p.landedAt !== null); }

/** The price as the board shows it: "£4.95", "R45" */
export const priceText = (v: number, symbol: string) => (Number.isInteger(v) && symbol !== "£" ? `${symbol}${v}` : `${symbol}${v.toFixed(2)}`);
/** The move as the board shows it: "▲ 0.4%" (green) or "▼ 1.2%" (red) */
export const moveText = (m: number) => `${m >= 0 ? "▲" : "▼"} ${Math.abs(m).toFixed(1)}%`;

/** Text decode (§5.1 #13): the letters resolve left to right out of random ones over `ms` */
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export function decodeAt(text: string, elapsed: number, ms: number, seed = 0): string {
  if (elapsed >= ms) return text;
  const k = Math.max(0, elapsed) / ms, n = Math.floor(k * text.length);
  const tick = Math.floor(elapsed / 40);
  return text.slice(0, n) + [...text.slice(n)].map((c, i) => (c === " " ? " " : LETTERS[(i * 7 + tick * 13 + seed * 3) % 26])).join("");
}
/** Split-flap (§5.1 #12): tile i cycles through digits and lands after 4 + 2i flips of `flipMs` */
export function flapAt(text: string, elapsed: number, flipMs = 45): string {
  const tick = Math.floor(Math.max(0, elapsed) / flipMs);
  return [...text].map((c, i) => {
    if (tick >= 4 + i * 2) return c;
    if (/\d/.test(c)) return String((i * 3 + tick * 7) % 10);
    if (/[A-Z]/.test(c)) return LETTERS[(i * 5 + tick * 11) % 26];
    return c;
  }).join("");
}
export const decodeMs = (full: boolean) => (full ? 520 : 200);
export const flapDoneMs = (text: string, flipMs = 45) => (4 + 2 * (text.length - 1)) * flipMs;
/** When the opening is over: the last landing (or when it's due) + the hold, and never before the line is typed */
export function doneAt(o: Opening, full: boolean): number {
  const landed = Math.max(o.lastFlightEnd(), ...o.pieces.map((p) => p.landedAt ?? 0));
  return Math.max(landed + o.T.fadeMs + o.T.doneHold, full ? o.T.lineAt + lineMs() + 600 : 0);
}
