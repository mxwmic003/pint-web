import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { pubFromCache } from "./PubLink";

describe("the pub page opens with what the list already has", () => {
  it("finds the pub in any cached list of pubs, and nothing else", () => {
    const qc = new QueryClient();
    qc.setQueryData(["rewards"], [{ id: 7, name: "not a pub" }]);
    qc.setQueryData(["pubs", "near"], [{ id: 6, name: "A", drinks: [], latitude: 1 }, { id: 7, name: "The Lamplighter (test)", drinks: [], latitude: 2 }]);
    expect(pubFromCache(qc, 7)?.name).toBe("The Lamplighter (test)");
    expect(pubFromCache(qc, 99)).toBeUndefined();
  });
});
