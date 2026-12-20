import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const rpc = vi.fn();
vi.mock("./supabase", () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));

const { fetchPopularPubs, fetchPubCrown, fetchPubCrowns, nearestPopular, POPULAR_METRES } = await import("./crown");
const { LONDON } = await import("./city");

const here = { lat: 51.5, lng: -0.1 };
const pub = (id: number, northMetres: number) => ({ id, latitude: here.lat + northMetres / 111_195, longitude: here.lng });

describe("Popular near you (46b)", () => {
  const rows = [{ pub_id: 1, people: 9 }, { pub_id: 2, people: 7 }, { pub_id: 3, people: 5 }, { pub_id: 4, people: 4 }, { pub_id: 5, people: 3 }];
  const pubs = [pub(1, 200), pub(2, POPULAR_METRES + 300), pub(3, 900), pub(4, 1_400), pub(5, 100)];

  it("keeps the server's order, only pubs within 1.5 km, at most 3", () => {
    expect(nearestPopular(rows, pubs, here).map((r) => [r.pub.id, r.people])).toEqual([[1, 9], [3, 5], [4, 4]]);
  });

  it("without a location, the city's top 3", () => {
    expect(nearestPopular(rows, pubs, null).map((r) => r.pub.id)).toEqual([1, 2, 3]);
  });

  it("skips pubs it couldn't load", () => {
    expect(nearestPopular(rows, [pub(5, 0)], here).map((r) => r.pub.id)).toEqual([5]);
  });

  it("sends only the city, never where you are", async () => {
    rpc.mockResolvedValueOnce({ data: [], error: null });
    await fetchPopularPubs({ id: "cape-town" } as never);
    expect(rpc).toHaveBeenLastCalledWith("popular_pubs", { p_city: "cape-town" });
    rpc.mockResolvedValueOnce({ data: [], error: null });
    await fetchPopularPubs({ id: "london" } as never);
    expect(rpc).toHaveBeenLastCalledWith("popular_pubs", {});
  });
});

describe("the crown (46b)", () => {
  it("one row or nothing", async () => {
    rpc.mockResolvedValueOnce({ data: [{ name: "Sam", is_me: false }], error: null });
    expect(await fetchPubCrown(7)).toEqual({ name: "Sam", is_me: false });
    expect(rpc).toHaveBeenLastCalledWith("pub_crown", { p_pub_id: 7 });
    rpc.mockResolvedValueOnce({ data: [], error: null });
    expect(await fetchPubCrown(7)).toBeNull();
  });

  it("recognition only: no money, prize or reward wording, nothing about drinking more", () => {
    const code = ["src/lib/crown.ts", "src/components/Crown.tsx"]
      .map((f) => readFileSync(f, "utf8").replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, ""))
      .join("\n").toLowerCase();
    for (const word of ["prize", "reward", "win ", "winner", "streak", "keep going", "badge", "credit", "drink more", "most pints"]) {
      expect(code, word).not.toContain(word);
    }
  });
});

describe("map pin crowns (46b pub_crowns)", () => {
  it("reads guests' is_me (null before 46b's fix) as not yours, and sends no location", async () => {
    rpc.mockResolvedValueOnce({ data: [{ pub_id: 7, is_me: null }, { pub_id: "8", is_me: true }], error: null });
    const m = await fetchPubCrowns({ id: LONDON } as never);
    expect([...m]).toEqual([[7, false], [8, true]]);
    expect(rpc).toHaveBeenLastCalledWith("pub_crowns", {});   // London: no argument, as the other city-aware calls
  });
});
