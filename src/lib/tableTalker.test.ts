import { describe, expect, it } from "vitest";
import qrcode from "qrcode-generator";
import { A6, contactLine, tableTalkerPdf, talkerContent, talkerFileName, winAnsi, wrap } from "./tableTalker";

const URL_ = "https://mxwmic003.github.io/pint-web/#/prices/pub/165";
const text = (pdf: Uint8Array) => new TextDecoder("latin1").decode(pdf);
const hexOf = (s: string, bold = true) => winAnsi(s, bold).bytes.map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();

describe("table talker PDF", () => {
  const pdf = text(tableTalkerPdf({ pubName: "The Lamplighter (test)", url: URL_ }));

  it("is a well-formed one-page A6 PDF", () => {
    expect(pdf.startsWith("%PDF-1.4\n")).toBe(true);
    expect(pdf.endsWith("%%EOF\n")).toBe(true);
    expect(pdf).toContain(`/MediaBox [0 0 ${A6.w} ${A6.h}]`);
    expect((A6.w / 72) * 25.4).toBeCloseTo(105, 0);
    expect((A6.h / 72) * 25.4).toBeCloseTo(148, 0);
    expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(1);
    // the cross-reference table points at each object exactly
    const start = Number(pdf.match(/startxref\n(\d+)/)![1]);
    expect(pdf.slice(start, start + 4)).toBe("xref");
    const offsets = [...pdf.slice(start).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    expect(offsets).toHaveLength(8);
    offsets.forEach((o, i) => expect(pdf.slice(o, o + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`));
    // the stream's stated length is its real length
    const len = Number(pdf.match(/<< \/Length (\d+) >>\nstream\n/)![1]);
    const body = pdf.slice(pdf.indexOf("stream\n") + 7, pdf.indexOf("\nendstream"));
    expect(body.length).toBe(len);
  });

  it("says Michael's words, the bar's name and Pint Trader on the K gradient", () => {
    for (const s of ["Our prices are on", "Pint Trader", "Scan to check or report one", "The Lamplighter (test)", "PINT TRADER"]) {
      expect(pdf).toContain(`<${hexOf(s)}>`);
    }
    expect(pdf).toContain(`<${hexOf("mxwmic003.github.io/pint-web", false)}>`);
    expect(pdf).toContain("/C0 [0.16 0.09 0.02] /C1 [0.54 0.29 0.03]");   // #2A1706 → #8A4A08 → #AC600B
    expect(pdf).toContain("/C1 [0.67 0.38 0.04]");
  });

  it("draws the QR for the bar's page, square for square", () => {
    const qr = qrcode(0, "M");
    qr.addData(URL_);
    qr.make();
    let dark = 0;
    for (let r = 0; r < qr.getModuleCount(); r++) for (let c = 0; c < qr.getModuleCount(); c++) if (qr.isDark(r, c)) dark++;
    const { stream, modules } = talkerContent({ pubName: "X", url: URL_ });
    expect(modules).toBe(dark);
    expect(stream.match(/ re$/gm)).toHaveLength(dark);
  });

  it("adds the contact line only when the variables are set", () => {
    expect(contactLine(undefined)).toBe("");
    expect(contactLine({ whatsapp: "", email: "" })).toBe("");
    expect(contactLine({ whatsapp: "+27 82 123 4567" })).toBe("Run a bar? List your prices free · WhatsApp +27 82 123 4567");
    expect(contactLine({ whatsapp: "+27 82 123 4567", email: "bars@example.com" }))
      .toBe("Run a bar? List your prices free · WhatsApp +27 82 123 4567 · email bars@example.com");
    const without = text(tableTalkerPdf({ pubName: "X", url: URL_ }));
    expect(without).not.toContain(hexOf("Run a bar?", false));
    const withIt = text(tableTalkerPdf({ pubName: "X", url: URL_, contact: { email: "bars@example.com" } }));
    expect(withIt).toContain(hexOf("Run a bar? List your prices free", false));
  });

  it("the QR stays big enough to scan with the longest name and the contact line (at least 40 mm)", () => {
    const { card } = talkerContent({ pubName: "The Very Long Named Old Coach and Horses Public House and Kitchen of Greater Bermondsey", url: URL_,
      contact: { whatsapp: "+27 00 000 0000", email: "a-rather-long-address-for-bars@example.com" } });
    expect((card / 72) * 25.4).toBeGreaterThan(40);
    expect((talkerContent({ pubName: "X", url: URL_ }).card / 72) * 25.4).toBeGreaterThan(60);
  });

  it("keeps a long name to two lines inside the margins", () => {
    const { stream } = talkerContent({ pubName: "The Very Long Named Old Coach and Horses Public House and Kitchen of Greater Bermondsey", url: URL_ });
    const nameLines = [...stream.matchAll(/BT \/F2 ([\d.]+) Tf 1 1 1 rg ([\d.]+) [\d.]+ Td/g)].filter((m) => Number(m[1]) <= 15 && Number(m[1]) >= 10);
    expect(nameLines.length).toBeLessThanOrEqual(3);   // two name lines + "Scan to check or report one"
    for (const m of [...stream.matchAll(/ ([\d.]+) [\d.]+ Td/g)]) expect(Number(m[1])).toBeGreaterThanOrEqual(21);
  });

  it("prints accented names and swaps what Helvetica can't print", () => {
    expect(winAnsi("Café", true).bytes).toEqual([67, 97, 102, 0xe9]);
    expect(winAnsi("Bar’s £5", false).bytes).toEqual([66, 97, 114, 0x92, 115, 32, 0xa3, 53]);
    expect(winAnsi("🍺", false).bytes).toEqual([63]);
    expect(wrap("Our prices are on Pint Trader", 25, true, 253.64)).toEqual(["Our prices are on", "Pint Trader"]);
  });

  it("names the file after the bar", () => {
    expect(talkerFileName("The Lamplighter (test)")).toBe("pint-trader-table-talker-the-lamplighter-test.pdf");
    expect(talkerFileName("Café Ñ")).toBe("pint-trader-table-talker-cafe-n.pdf");
    expect(talkerFileName("🍺")).toBe("pint-trader-table-talker-bar.pdf");
  });
});
