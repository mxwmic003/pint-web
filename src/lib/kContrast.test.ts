import { describe, expect, it } from "vitest";

// Design K's colour pairs (design/K_DESIGN.md section 6): body text needs 4.5:1, large text and icons 3:1.
// Glass is translucent, so each glass pair is checked over the LIGHTEST part of the gradient (#AC600B, the bottom; #E08A12 until 13 Dec),
// the worst case. If you change a token in src/k.css, change it here too.
type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const over = (top: RGB, alpha: number, under: RGB): RGB => top.map((c, i) => c * alpha + under[i] * (1 - alpha)) as RGB;
const lum = ([r, g, b]: RGB) => {
  const f = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
export const contrast = (a: RGB, b: RGB) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const GRADIENT_LIGHTEST = hex("#AC600B");   // 13 Dec (contrast, same as the app): was #E08A12
const DARK = hex("#1A0F05");
const glassCard = over(DARK, 0.42, GRADIENT_LIGHTEST);                       // rgba(26,15,5,.42)
const glassHero = over(hex("#FFFFFF"), 0.18, over(DARK, 0.62, GRADIENT_LIGHTEST)); // white .18 on the .62 tint
const tabbarGlass = over(DARK, 0.55, GRADIENT_LIGHTEST);
const secondaryOnScrim = over(hex("#FFFFFF"), 0.14, over(DARK, 0.5, GRADIENT_LIGHTEST)); // Continue as guest, on the welcome scrim (.5)
const solid = hex("#3A2008");                                                // reduced transparency
const movePill = over(hex("#0A0907"), 0.88, GRADIENT_LIGHTEST);                  // up/down values on glass sit on this
const board = hex("#0A0907"), boardRow = hex("#151310"), tabbarBoard = hex("#0E0C09");

// STOUT (dark mode, 9 Dec): checked over its lightest part, the bottom #4A2412
const STOUT_LIGHTEST = hex("#4A2412");
const CREAM = hex("#FFECCD");
const stoutCard = over(CREAM, 0.08, STOUT_LIGHTEST);                                   // rgba(255,236,205,.08)
const stoutHero = over(CREAM, 0.12, over(DARK, 0.62, STOUT_LIGHTEST));                 // the hero's cream .12 on the .62 tint
const stoutTabbar = over(hex("#0E0806"), 0.72, STOUT_LIGHTEST);
const stoutMovePill = over(hex("#0A0907"), 0.88, STOUT_LIGHTEST);
const stoutSolid = hex("#24120A"), stoutSheet = hex("#1A0D07");
const stoutScrim = over(CREAM, 0.08, STOUT_LIGHTEST);                                  // Welcome's buttons panel
// The map's chips (Plan a crawl, Filters) sit over the light map tiles, on a dark .94 fill
const MAP_LIGHT = hex("#F2EFE9");
const mapChip = over(DARK, 0.94, MAP_LIGHT);

const BODY = 4.5, LARGE = 3;
const pairs: [string, RGB, RGB, number][] = [
  ["white on a glass card", hex("#FFFFFF"), glassCard, BODY],
  ["#FFE7B0 on a glass card", hex("#FFE7B0"), glassCard, BODY],
  ["#F7D9A8 on a glass card (large text only)", hex("#F7D9A8"), glassCard, LARGE],
  ["white on the glass hero", hex("#FFFFFF"), glassHero, BODY],
  ["#FFE7B0 on the glass hero", hex("#FFE7B0"), glassHero, BODY],
  ["up green on the glass move pill", hex("#3DDC84"), movePill, BODY],
  ["down red on the glass move pill", hex("#FF6B6B"), movePill, BODY],
  ["white tab on the glass tab bar", hex("#FFFFFF"), tabbarGlass, BODY],
  ["white on Continue as guest", hex("#FFFFFF"), secondaryOnScrim, BODY],
  ["#3A1F04 on the white button", hex("#3A1F04"), hex("#FFFFFF"), BODY],
  ["white on the solid card", hex("#FFFFFF"), solid, BODY],
  ["#FFE7B0 on the solid card", hex("#FFE7B0"), solid, BODY],
  ["white on the solid hero #5A3510", hex("#FFFFFF"), hex("#5A3510"), BODY],
  ["#FFE7B0 on the solid hero #5A3510", hex("#FFE7B0"), hex("#5A3510"), BODY],
  ["on-board on the board", hex("#FFF6E0"), board, BODY],
  ["on-board on a board row", hex("#FFF6E0"), boardRow, BODY],
  ["muted on a board row", hex("#9A9284"), boardRow, BODY],
  ["amber on the board", hex("#FFB81C"), board, BODY],
  ["amber on a board row", hex("#FFB81C"), boardRow, BODY],
  ["up green #3DDC84 on the board", hex("#3DDC84"), board, BODY],
  ["down red #FF6B6B on the board", hex("#FF6B6B"), board, BODY],
  ["up green on a board row", hex("#3DDC84"), boardRow, BODY],
  ["down red on a board row", hex("#FF6B6B"), boardRow, BODY],
  ["up green on the board tab bar / ticker", hex("#3DDC84"), tabbarBoard, BODY],
  ["down red on the board tab bar / ticker", hex("#FF6B6B"), tabbarBoard, BODY],
  ["dark text on the green pill", hex("#0A0907"), hex("#3DDC84"), BODY],
  ["dark text on the red pill", hex("#0A0907"), hex("#FF6B6B"), BODY],
  ["bad news #FFE1C2 on a glass card", hex("#FFE1C2"), glassCard, BODY],
  ["good news #D2E9FF on a glass card", hex("#D2E9FF"), glassCard, BODY],
  ["good news #6CB8FF on a board row", hex("#6CB8FF"), boardRow, BODY],
  ["dark text on the cream bad fill (danger button, badge)", hex("#1A0F05"), hex("#FFE1C2"), BODY],
  ["dark text on the red bad fill (board)", hex("#1A0F05"), hex("#FF6B6B"), BODY],
  ["dark text on the good fill (glass)", hex("#0A0907"), hex("#D2E9FF"), BODY],
  ["Home portfolio card: value #FFF6E0 on #0E0C09", hex("#FFF6E0"), hex("#0E0C09"), BODY],
  ["Home portfolio card: label amber on #0E0C09", hex("#FFB81C"), hex("#0E0C09"), BODY],
  ["Home portfolio card: sub #9A9284 on #0E0C09", hex("#9A9284"), hex("#0E0C09"), BODY],
  ["the Reliable label: dark on #6CB8FF", hex("#0A0907"), hex("#6CB8FF"), BODY],
  ["amber tab on the board tab bar", hex("#FFB81C"), tabbarBoard, BODY],
  ["#0A0907 on the amber button", hex("#0A0907"), hex("#FFB81C"), BODY],
  ["flap text on a flap tile", hex("#FFF6E0"), hex("#1B1813"), BODY],
  ["Ask icon amber on #1B1813", hex("#FFB81C"), hex("#1B1813"), LARGE],
  ["focus ring white on the glass gradient", hex("#FFFFFF"), GRADIENT_LIGHTEST, 2.2],   // outline also sits on cards; see note
  ["amber pin border on white", hex("#FFB81C"), hex("#FFFFFF"), 1.5],                   // the pin's text carries it (#2A1706 on white)
  ["pin text #2A1706 on white", hex("#2A1706"), hex("#FFFFFF"), BODY],
  // STOUT (dark mode)
  ["stout: text #FFF3E0 on a card", hex("#FFF3E0"), stoutCard, BODY],
  ["stout: muted #E8CBA0 on a card", hex("#E8CBA0"), stoutCard, BODY],
  ["stout: text #FFF3E0 straight on the gradient bottom", hex("#FFF3E0"), STOUT_LIGHTEST, BODY],
  ["stout: muted #E8CBA0 straight on the gradient bottom", hex("#E8CBA0"), STOUT_LIGHTEST, BODY],
  ["stout: text on the hero", hex("#FFF3E0"), stoutHero, BODY],
  ["stout: muted on the hero", hex("#E8CBA0"), stoutHero, BODY],
  ["stout: tab text on the tab bar", hex("#FFF6E0"), stoutTabbar, BODY],
  ["stout: up green on the move pill", hex("#3DDC84"), stoutMovePill, BODY],
  ["stout: down red on the move pill", hex("#FF6B6B"), stoutMovePill, BODY],
  ["stout: bad news #FFE1C2 on a card", hex("#FFE1C2"), stoutCard, BODY],
  ["stout: good news #D2E9FF on a card", hex("#D2E9FF"), stoutCard, BODY],
  ["stout: text on the solid card", hex("#FFF3E0"), stoutSolid, BODY],
  ["stout: muted on the solid card", hex("#E8CBA0"), stoutSolid, BODY],
  ["stout: text on a sheet", hex("#FFF3E0"), stoutSheet, BODY],
  ["stout: white on the Welcome buttons panel", hex("#FFFFFF"), stoutScrim, BODY],
  ["stout: white on Continue as guest", hex("#FFFFFF"), over(hex("#FFFFFF"), 0.14, stoutScrim), BODY],
  ["stout: amber flap text area / the Home portfolio card sits on it", hex("#FFB81C"), hex("#0E0C09"), BODY],
  // KPassport stamped tile: white .2 on the .62 dark tint (k-reference-2)
  ["passport tile: white on the stamped tile", hex("#FFFFFF"), over(hex("#FFFFFF"), 0.2, over(DARK, 0.62, GRADIENT_LIGHTEST)), BODY],
  ["passport tile (stout): #FFF3E0 on the stamped tile", hex("#FFF3E0"), over(hex("#FFFFFF"), 0.2, over(DARK, 0.62, STOUT_LIGHTEST)), BODY],
  // Explore chips (9 Dec)
  ["map chip: white on the dark fill over the map", hex("#FFFFFF"), mapChip, BODY],
  ["map chip (stout): #FFF3E0 on the dark fill over the map", hex("#FFF3E0"), mapChip, BODY],
  // Contrast audit (Michael, 13 Dec): the pairs that failed on screen, as fixed
  ["link-button (Sign up or sign in): #3A1F04 on the white button", hex("#3A1F04"), hex("#FFFFFF"), BODY],
  ["tab label #FFF6E0 at .86 on the lager tab bar (.8) over a white card", over(hex("#FFF6E0"), 0.86, over(DARK, 0.8, hex("#FFFFFF"))), over(DARK, 0.8, hex("#FFFFFF")), BODY],
  ["tab label on the lager tab bar (.8) over the gradient bottom", over(hex("#FFF6E0"), 0.86, over(DARK, 0.8, GRADIENT_LIGHTEST)), over(DARK, 0.8, GRADIENT_LIGHTEST), BODY],
  ["stout: tab label at .86 on the tab bar (.72) over a white card", over(hex("#FFF6E0"), 0.86, over(hex("#0E0806"), 0.72, hex("#FFFFFF"))), over(hex("#0E0806"), 0.72, hex("#FFFFFF")), BODY],
  ["selected segment: #3A1F04 on the white pill", hex("#3A1F04"), hex("#FFFFFF"), BODY],
  ["map credit link #2A1706 on MapLibre's white box", hex("#2A1706"), hex("#FFFFFF"), BODY],
  ["map note: white on the dark fill over the light map", hex("#FFFFFF"), mapChip, BODY],
  ["tag (LIVE): white on its dark tint over a glass card", hex("#FFFFFF"), over(DARK, 0.4, glassCard), BODY],
  ["tag (LIVE): white on its dark tint straight on the gradient bottom", hex("#FFFFFF"), over(DARK, 0.4, GRADIENT_LIGHTEST), BODY],
  ["stout: tag (LIVE) #FFF3E0 on its dark tint over a card", hex("#FFF3E0"), over(DARK, 0.4, stoutCard), BODY],
  ["Market, not-yet pubs: muted #9A9284 on a board row (no fade)", hex("#9A9284"), boardRow, BODY],
  ["plain look (/admin): link gold #7A5C18 on the cream page #F4EDE1 (was #8A6A1F, 4.3:1)", hex("#7A5C18"), hex("#F4EDE1"), BODY],
];

// STOUT variety (10 Dec, Michael): a deep ruby band mid-gradient (stout held to the light), a creamy head glow at the top,
// and cards in four tints. Every text colour is checked on every card tint, over every stop of the gradient (and the head).
const HEAD = over(hex("#FFE4BC"), 0.2, hex("#0E0806"));                                // the glow at its brightest, over the top
const STOUT_UNDER: [string, RGB][] = [["the head", HEAD], ["the top", hex("#0E0806")], ["#2A0D10", hex("#2A0D10")],
  ["the ruby band", hex("#4A1219")], ["#3A1A10", hex("#3A1A10")], ["the bottom", STOUT_LIGHTEST]];
const STOUT_TINTS: [string, RGB, number][] = [["cream", CREAM, 0.08], ["ruby", hex("#B23440"), 0.2], ["tan", hex("#D6A46C"), 0.16], ["amber", hex("#C47030"), 0.16]];
for (const [tint, colour, alpha] of STOUT_TINTS) {
  for (const [where, under] of STOUT_UNDER) {
    const card = over(colour, alpha, under);
    pairs.push([`stout: text on a ${tint} card over ${where}`, hex("#FFF3E0"), card, BODY],
      [`stout: muted on a ${tint} card over ${where}`, hex("#E8CBA0"), card, BODY],
      [`stout: bad news on a ${tint} card over ${where}`, hex("#FFE1C2"), card, BODY]);
  }
}
for (const [where, under] of STOUT_UNDER) pairs.push([`stout: muted text straight on ${where}`, hex("#E8CBA0"), under, BODY]);

describe("Design K contrast", () => {
  for (const [name, fg, bg, need] of pairs) {
    it(`${name} ≥ ${need}:1`, () => { expect(contrast(fg, bg)).toBeGreaterThanOrEqual(need); });
  }
  // The rule Michael set (13 Dec): text on white or light uses dark ink, never white, cream or amber
  it("white, cream and amber text on white all fail (so they're never used there)", () => {
    for (const ink of ["#FFFFFF", "#FFF3E0", "#FFF6E0", "#FFE7B0", "#E8CBA0", "#FFB81C"]) expect(contrast(hex(ink), hex("#FFFFFF"))).toBeLessThan(BODY);
  });
  it("fading a whole list to 75% takes the board's muted text below AA (why .k-not-yet isn't faded)", () => {
    expect(contrast(over(hex("#9A9284"), 0.75, boardRow), boardRow)).toBeLessThan(BODY);
  });
  // 13 Dec: the bottom is dark enough for white body text straight on the gradient (the app's section headers sit there)
  it("white body text straight on the gradient bottom passes", () => {
    expect(contrast(hex("#FFFFFF"), GRADIENT_LIGHTEST)).toBeGreaterThanOrEqual(BODY);
  });
  it("cream #FFE7B0 straight on the gradient bottom still fails: cream is for cards only", () => {
    expect(contrast(hex("#FFE7B0"), GRADIENT_LIGHTEST)).toBeLessThan(BODY);
  });
});

// The printed table-talker (src/lib/tableTalker.ts, 14 Dec): the lager gradient with no glass on top
describe("table talker", () => {
  const mix = (a: RGB, b: RGB, t: number): RGB => a.map((c, i) => c + (b[i] - c) * t) as RGB;
  it("white text passes on all of the gradient, down to its bottom", () => {
    for (let t = 0; t <= 1; t += 0.05) {
      const bg = t <= 0.45 ? mix(hex("#2A1706"), hex("#8A4A08"), t / 0.45) : mix(hex("#8A4A08"), GRADIENT_LIGHTEST, (t - 0.45) / 0.55);
      expect(contrast(hex("#FFFFFF"), bg)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("the amber PINT TRADER at the top (the top 15%) and the QR's dark squares on white", () => {
    expect(contrast(hex("#FFB81C"), mix(hex("#2A1706"), hex("#8A4A08"), 0.15 / 0.45))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(DARK, hex("#FFFFFF"))).toBeGreaterThanOrEqual(15);
  });
});
