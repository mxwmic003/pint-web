import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

vi.mock("../config", async (orig) => {
  const real = await orig<typeof import("../config")>();
  return { ...real, LIVE_SQL: { ...real.LIVE_SQL, unlocks: true } };
});
vi.mock("./supabase", () => ({ supabase: {} }));

// No browser here: a small in-memory localStorage and window events (as cityTrip.test.ts)
const store = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, String(v)); },
  removeItem: (k: string) => { store.delete(k); }, clear: () => store.clear(),
} });
Object.defineProperty(globalThis, "window", { configurable: true, value: { dispatchEvent: () => true } });

const { dayOf, hasAnswers, loadMode, localPubIds, pubOpened, saveMode } = await import("./unlocks");

const at = (s: string) => new Date(`${s}T12:00:00`);

describe("Your locals (in this browser only)", () => {
  beforeEach(() => localStorage.clear());

  it("needs one pub on 3 different days; many opens in a day count once", () => {
    pubOpened(7, at("2026-12-01"));
    pubOpened(7, at("2026-12-01"));
    pubOpened(7, at("2026-12-01"));
    pubOpened(7, at("2026-12-02"));
    expect(localPubIds(3, at("2026-12-02"))).toEqual([]);
    pubOpened(7, at("2026-12-05"));
    expect(localPubIds(3, at("2026-12-05"))).toEqual([7]);
  });

  it("forgets days older than 60, so a pub stops being a local", () => {
    for (const d of ["2026-10-01", "2026-10-02", "2026-10-03"]) pubOpened(9, at(d));
    expect(localPubIds(3, at("2026-10-03"))).toEqual([9]);
    expect(localPubIds(3, at("2026-12-15"))).toEqual([]);
  });

  it("puts the pub opened on the most days first; 3 pubs on one day don't make a local", () => {
    for (const d of ["2026-12-01", "2026-12-02", "2026-12-03"]) pubOpened(2, at(d));
    for (const d of ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]) pubOpened(5, at(d));
    pubOpened(11, at("2026-12-04")); pubOpened(12, at("2026-12-04")); pubOpened(13, at("2026-12-04"));
    expect(localPubIds(3, at("2026-12-04"))).toEqual([5, 2]);
  });

  it("stores only pub ids and days (no location, nothing else)", () => {
    pubOpened(4, at("2026-12-01"));
    expect(JSON.parse(localStorage.getItem("localsDays")!)).toEqual({ "4": ["2026-12-01"] });
    expect(dayOf(at("2026-01-09"))).toBe("2026-01-09");
  });
});

describe("Settings › Features switches", () => {
  beforeEach(() => localStorage.clear());

  it("start automatic; switching on early or off is remembered; switching to what it would be anyway goes back to automatic", () => {
    expect(loadMode("your_taste")).toBe("automatic");
    saveMode("your_taste", true, false);
    expect(loadMode("your_taste")).toBe("on");
    saveMode("your_taste", false, false);
    expect(loadMode("your_taste")).toBe("automatic");
    saveMode("pints_you_like", false, true);
    expect(loadMode("pints_you_like")).toBe("off");
  });
});

describe("first-launch taps", () => {
  it("are sent only as a yes/no: any answer counts", () => {
    expect(hasAnswers({ uses: [], drinks: [], vibes: [], homeArea: "" })).toBe(false);
    expect(hasAnswers({ uses: [], drinks: ["Stout"], vibes: [], homeArea: "" })).toBe(true);
    expect(hasAnswers({ uses: [], drinks: [], vibes: [], homeArea: "Soho" })).toBe(true);
  });
});

describe("progression wording (the pattern's tests)", () => {
  const files = ["src/lib/unlocks.ts", "src/components/Unlocks.tsx"].map((f) => readFileSync(f, "utf8"));
  it("never says streak, keep going, points, reward, prize or badge", () => {
    for (const s of files) expect(s.replace(/\/\/.*$/gm, "")).not.toMatch(/streak|keep going|points|reward|prize|badge/i);
  });
  it("reads the soft lines from the server instead of copying them", () => {
    for (const s of files) expect(s).not.toMatch(/rated a few different pints|mostly chance|keep coming back to in the app/);
  });
});
