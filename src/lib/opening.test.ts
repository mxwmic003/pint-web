import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import {
  ART_SIZE, decodeAt, doneAt, flapAt, flightStart, FULL, KINDS, lineAt, lineMs, MIN_SCALE, moveText, Opening, orbitEnd,
  piecesFor, priceText, ringFor, sampleRows, SHORT, SPRING, step, SWING, target, type Layout,
} from "./opening";

// The signature opening's engine (Standard §5.4, Michael's approved demo of 2 Jan 2027)

function layoutFor(width: number, height: number): Layout {
  const gw = Math.max(150, Math.min(320, width * 0.48, height * 0.26));
  const plusY = height - gw * 0.736 + gw * 1.364 * 0.09;
  const cells: Layout["cells"] = {};
  sampleRows("london").forEach((_, row) => KINDS.forEach((k, i) => { cells[`${row}:${k}`] = { x: 40 + i * (width - 80) / 4, y: 200 + row * 40, h: 28 }; }));
  return { width, height, glassWidth: gw, plus: { x: width / 2, y: plusY }, cells };
}
const SIZES = { small: [375, 667], large: [430, 932], desktop: [1440, 900], tiny: [320, 568] } as const;

describe("the pieces", () => {
  it("each row sends a pint, sign, tag and ticket, plus a crown when the pub has one", () => {
    const rows = sampleRows("london"), p = piecesFor(rows);
    expect(p.length).toBe(rows.length * 4 + rows.filter((r) => r.crown).length);
    rows.forEach((r, i) => expect(p.filter((x) => x.row === i).map((x) => x.kind)).toEqual(KINDS.filter((k) => k !== "crown" || r.crown)));
  });
  it("they land one at a time, row by row, ~45 ms apart", () => {
    const p = piecesFor(sampleRows("london"));
    const starts = p.map((x) => flightStart(FULL, x));
    for (let i = 1; i < starts.length; i++) expect(starts[i] - starts[i - 1]).toBe(45);
    expect(p.map((x) => x.row)).toEqual([...p.map((x) => x.row)].sort((a, b) => a - b));
  });
  it("every piece has its own place on the ring", () => {
    const p = piecesFor(sampleRows("london"));
    expect(new Set(p.map((x) => x.index)).size).toBe(p.length);
  });
  it("Cape Town has its own sample rows, in rand", () => {
    expect(sampleRows("cape-town")[0].name).not.toBe(sampleRows("london")[0].name);
    expect(priceText(45, "R")).toBe("R45");
    expect(priceText(4.95, "£")).toBe("£4.95");
  });
});

describe("the ring", () => {
  for (const [name, [w, h]] of Object.entries(SIZES)) {
    it(`stays around the glass and on screen (${name} ${w}×${h})`, () => {
      const L = layoutFor(w, h), R = ringFor(L);
      expect(R.scale).toBeGreaterThanOrEqual(MIN_SCALE);
      expect(R.scale).toBeLessThanOrEqual(1);
      const halfW = 38 * R.scale * 1.05, halfH = 37 * R.scale * 1.05;
      expect(R.cx - R.rx - halfW).toBeGreaterThanOrEqual(0);
      expect(R.cx + R.rx + halfW).toBeLessThanOrEqual(w);
      expect(R.cy + R.ry + halfH).toBeLessThanOrEqual(h);
      expect(R.rx).toBeGreaterThan(L.glassWidth * 0.5);   // wider than the glass: it goes round it
      // and no piece is ever drawn off screen while it orbits
      const o = new Opening(sampleRows("london"), L, FULL);
      for (let ms = 3500; ms < orbitEnd(FULL); ms += 100) {
        for (const f of o.advance(ms)) {
          if (f.pose.stage !== "orbit") continue;
          expect(f.piece.px).toBeGreaterThan(0); expect(f.piece.px).toBeLessThan(w);
          expect(f.piece.py).toBeGreaterThan(0); expect(f.piece.py).toBeLessThan(h);
        }
      }
    });
  }
  it("is about 0.85 × the glass wide and 0.38 of that high, centred just below the +", () => {
    const L = layoutFor(1440, 900), R = ringFor(L);
    expect(R.rx).toBeCloseTo(L.glassWidth * 0.85);
    expect(R.ry).toBeCloseTo(R.rx * 0.38);
    expect(R.cy).toBeCloseTo(L.plus.y + L.glassWidth * 0.12);
  });
  it("the front half is in front of the glass and bigger; the back half behind and smaller", () => {
    const L = layoutFor(430, 932), R = ringFor(L), p = piecesFor(sampleRows("london"));
    const poses = p.map((x) => target(4000, x, R, L, FULL)).filter((q) => q.stage === "orbit");
    const front = poses.filter((q) => q.front), back = poses.filter((q) => !q.front);
    expect(front.length).toBeGreaterThan(0); expect(back.length).toBeGreaterThan(0);
    expect(Math.max(...back.map((q) => q.scale))).toBeLessThan(Math.max(...front.map((q) => q.scale)));
    expect(Math.min(...front.map((q) => q.y))).toBeGreaterThanOrEqual(R.cy - 6);   // front = lower half (nearer to us)
  });
  it("makes 1.5 turns over ~3.5 s", () => {
    expect(FULL.turns).toBe(1.5);
    expect(FULL.orbitMs).toBeGreaterThanOrEqual(3300); expect(FULL.orbitMs).toBeLessThanOrEqual(3700);
  });
});

describe("sprout", () => {
  it("rises in a high arc (~0.6 × the glass above the rim), growing from 25 %", () => {
    const L = layoutFor(430, 932), R = ringFor(L), p = piecesFor(sampleRows("london"))[0];
    const at = FULL.sproutAt + p.index * FULL.sproutStagger;
    const first = target(at + 1, p, R, L, FULL);
    expect(first.scale / R.scale).toBeLessThan(0.3);
    const top = Math.min(...Array.from({ length: 50 }, (_, i) => target(at + (i / 50) * FULL.sproutMs, p, R, L, FULL).y));
    expect(L.plus.y - top).toBeGreaterThan(L.glassWidth * 0.45);
  });
  it("pieces leave ~30 ms apart", () => expect(FULL.sproutStagger).toBe(30));
});

describe("dangle", () => {
  it("springs are 95/11 while orbiting and 170/16 while landing", () => {
    expect(SPRING.orbit).toEqual({ k: 95, c: 11 }); expect(SPRING.landing).toEqual({ k: 170, c: 16 });
  });
  it("a piece lags, overshoots a little, then settles", () => {
    const p = piecesFor(sampleRows("london"))[0];
    let max = 0;
    for (let i = 0; i < 600; i++) { step(p, 100, 0, false); max = Math.max(max, p.px); }
    expect(max).toBeGreaterThan(100);        // overshoots
    expect(max).toBeLessThan(130);           // only a little
    expect(Math.abs(p.px - 100)).toBeLessThan(0.5);
  });
  it("it swings against its sideways speed, never past ±38°, pivoting 8 % down", () => {
    const p = piecesFor(sampleRows("london"))[0];
    let most = 0;
    for (let i = 0; i < 60; i++) { step(p, 2000, 0, false); most = Math.min(most, p.ang); }
    expect(most).toBeLessThan(-5);           // moving right → tilts left
    expect(most).toBeGreaterThanOrEqual(-SWING.maxDeg);
    expect(SWING.pivot).toBe(0.08);
  });
});

describe("populate and timing", () => {
  it("the first time takes 10–14 s; later visits 2–3 s", () => {
    for (const [T, full, lo, hi] of [[FULL, true, 10_000, 14_000], [SHORT, false, 2_000, 3_000]] as const) {
      const o = new Opening(sampleRows("london"), layoutFor(430, 932), T);
      let ms = 0;
      while (!o.finished() && ms < 20_000) { ms += 50; o.advance(ms); }
      expect(o.finished()).toBe(true);
      const end = doneAt(o, full) + (full ? 450 : 0);    // + the sentence and button fading in
      expect(end).toBeGreaterThanOrEqual(lo); expect(end).toBeLessThanOrEqual(hi);
    }
  });
  it("every cell is filled by its own piece landing there", () => {
    const L = layoutFor(430, 932), o = new Opening(sampleRows("london"), L, FULL);
    let ms = 0;
    while (!o.finished() && ms < 20_000) { ms += 50; o.advance(ms); }
    for (const p of o.pieces) {
      expect(p.landedAt).not.toBeNull();
      const c = L.cells[`${p.row}:${p.kind}`];
      expect(Math.hypot(p.px - c.x, p.py - c.y)).toBeLessThan(4);
      expect(p.landedAt!).toBeGreaterThanOrEqual(flightStart(FULL, p) + FULL.flightMs);
    }
  });
  it("the same at 60 and 120 fps (fixed physics step)", () => {
    const a = new Opening(sampleRows("london"), layoutFor(430, 932), FULL), b = new Opening(sampleRows("london"), layoutFor(430, 932), FULL);
    for (let ms = 0; ms <= 7000; ms += 1000 / 60) a.advance(ms);
    for (let ms = 0; ms <= 7000; ms += 1000 / 120) b.advance(ms);
    a.advance(7000); b.advance(7000);
    a.pieces.forEach((p, i) => expect(p.px).toBeCloseTo(b.pieces[i].px, 0));
  });
});

describe("the words and cells", () => {
  it("the line types 'Your round', strikes it, then types ' pint, priced live.'", () => {
    expect(lineAt(450).head).toBe("Your ");
    expect(lineAt(1000 + 700 + 100)).toMatchObject({ struck: true, tail: "" });
    expect(lineAt(lineMs())).toMatchObject({ struck: true, tail: " pint, priced live.", done: true });
  });
  it("the name decodes into the real name; the price flaps onto the real price", () => {
    expect(decodeAt("The Crown", 100, 520)).not.toBe("The Crown");
    expect(decodeAt("The Crown", 520, 520)).toBe("The Crown");
    expect(flapAt("£4.95", 0)).not.toBe("£4.95");
    expect(flapAt("£4.95", 12 * 45)).toBe("£4.95");
    expect(moveText(0.4)).toBe("▲ 0.4%"); expect(moveText(-1.2)).toBe("▼ 1.2%");
  });
  it("the drawings are separate files, one per piece, at the sizes the engine expects", () => {
    for (const k of [...KINDS, "glass"]) {
      const f = `src/assets/opening/${k}.svg`;
      expect(existsSync(f)).toBe(true);
      if (k === "glass") continue;
      const svg = readFileSync(f, "utf8");
      expect(svg).toContain(`width="${ART_SIZE[k as keyof typeof ART_SIZE].w}"`);
      expect(svg).toContain(`height="${ART_SIZE[k as keyof typeof ART_SIZE].h}"`);
    }
  });
});
