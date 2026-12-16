import { describe, expect, it, vi } from "vitest";

const rpc = vi.fn(async () => ({ data: { ok: true }, error: null }));
vi.mock("./supabase", () => ({ supabase: { rpc } }));
const { ratePint } = await import("./ratings");

// 45a (pint freshness): p_freshness is sent only when chosen (0 = flat, 1 = OK, 2 = fresh), so a rating changed without
// it keeps its earlier value and the call still works before 45a is live
describe("ratePint freshness", () => {
  it("leaves p_freshness out when nothing is chosen", async () => {
    await ratePint(1, "Guinness", 8, ["lively", "cold"]);
    expect(rpc).toHaveBeenLastCalledWith("rate_pint", { p_pub_id: 1, p_drink_name: "Guinness", p_score: 8, p_tags: ["cold", "lively"] });
  });
  it("sends 0 for flat (not dropped as falsy) and 2 for fresh", async () => {
    await ratePint(1, "Guinness", 1, [], 0);
    expect(rpc).toHaveBeenLastCalledWith("rate_pint", expect.objectContaining({ p_score: 1, p_freshness: 0 }));
    await ratePint(1, "Guinness", 10, [], 2);
    expect(rpc).toHaveBeenLastCalledWith("rate_pint", expect.objectContaining({ p_freshness: 2 }));
  });
});
