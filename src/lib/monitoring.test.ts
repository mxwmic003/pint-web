import { describe, expect, it } from "vitest";
import { scrub } from "./monitoring";

describe("bug reports carry no contact details", () => {
  it("blanks out emails and phone numbers", () => {
    expect(scrub("mail me at a.b@example.co.uk or 07700 900123")).toBe("mail me at [email removed] or [number removed]");
    expect(scrub("+44 (0)20 7946 0018 broke")).toBe("[number removed] broke");
  });
  it("leaves prices and ordinary numbers alone", () => {
    expect(scrub("Guinness showed £6.95 then 12 pints")).toBe("Guinness showed £6.95 then 12 pints");
  });
});
