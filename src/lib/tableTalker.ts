import qrcode from "qrcode-generator";

// The table-talker (Michael, 14 Dec): an A6 card a bar prints for its tables. "Our prices are on Pint Trader", a QR to
// the bar's own page, "Scan to check or report one", and Pint Trader's contact line for other bars. Built here as a
// small PDF (no library): A6 exactly, the QR drawn as squares so it stays sharp at any printer size, the text in the
// PDF's built-in Helvetica, and the K lager gradient behind it (white text passes AA on all of it, kContrast.test.ts).

export const A6 = { w: 297.64, h: 419.53 };   // 105 × 148 mm in points

export type TalkerInput = {
  pubName: string;
  url: string;                                  // the bar's page on the website
  contact?: { whatsapp?: string; email?: string };
};

// Helvetica and Helvetica-Bold widths (Adobe's standard metrics, 1/1000 em) for the printable ASCII characters 32–126
const HELV = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
// the few WinAnsi characters past ASCII a name or contact line is likely to use: [code, Helvetica width, bold width]
const EXTRA: Record<string, [number, number, number]> = {
  "€": [0x80, 556, 556], "‘": [0x91, 222, 278], "’": [0x92, 222, 278], "“": [0x93, 333, 500], "”": [0x94, 333, 500],
  "•": [0x95, 350, 350], "–": [0x96, 556, 556], "—": [0x97, 1000, 1000], "·": [0xb7, 278, 278], "£": [0xa3, 556, 556],
};

/** Each character as a WinAnsi byte with its width. Accented Latin letters keep their byte and take the plain letter's
 *  width (Helvetica's accented letters are as wide); anything else becomes its plain letter, or "?" */
export function winAnsi(text: string, bold: boolean): { bytes: number[]; width: number } {
  const bytes: number[] = [];
  let width = 0;
  for (const ch of text.normalize("NFC")) {
    const code = ch.codePointAt(0)!;
    const base = ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
    const ascii = (c: number) => (bold ? BOLD : HELV)[c - 32];
    if (code >= 32 && code <= 126) { bytes.push(code); width += ascii(code); }
    else if (EXTRA[ch]) { bytes.push(EXTRA[ch][0]); width += EXTRA[ch][bold ? 2 : 1]; }
    else if (code >= 0xc0 && code <= 0xff && base.length === 1 && base.charCodeAt(0) < 127) { bytes.push(code); width += ascii(base.charCodeAt(0)); }
    else if (base.length === 1 && base.charCodeAt(0) >= 32 && base.charCodeAt(0) <= 126) { bytes.push(base.charCodeAt(0)); width += ascii(base.charCodeAt(0)); }
    else if (/\s/.test(ch)) { bytes.push(32); width += 278; }
    else { bytes.push(63); width += ascii(63); }
  }
  return { bytes, width };
}

const textWidth = (t: string, size: number, bold: boolean) => (winAnsi(t, bold).width * size) / 1000;

/** Words into lines no wider than max (a single word too long for a line gets a line of its own) */
export function wrap(text: string, size: number, bold: boolean, max: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(next, size, bold) > max) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** The biggest size (down to min) at which the text fits in maxLines lines; at min it's cut with "…" */
function fit(text: string, size: number, min: number, bold: boolean, max: number, maxLines: number): { size: number; lines: string[] } {
  for (let s = size; s >= min; s -= 0.5) {
    const lines = wrap(text, s, bold, max);
    if (lines.length <= maxLines && lines.every((l) => textWidth(l, s, bold) <= max)) return { size: s, lines };
  }
  const lines = wrap(text, min, bold, max).slice(0, maxLines);
  let last = lines[maxLines - 1] ?? "";
  while (last && textWidth(`${last}…`, min, bold) > max) last = last.slice(0, -1);
  lines[maxLines - 1] = `${last.trimEnd()}…`;
  return { size: min, lines };
}

const hex = (bytes: number[]) => `<${bytes.map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase()}>`;
const n = (v: number) => (Math.round(v * 100) / 100).toString();
const rgb = (h: string) => [1, 3, 5].map((i) => n(parseInt(h.slice(i, i + 2), 16) / 255)).join(" ");

/** The contact line, from the repository variables: "Run a bar? List your prices free · WhatsApp … · email …" */
export function contactLine(c: TalkerInput["contact"]): string {
  const parts = [c?.whatsapp && `WhatsApp ${c.whatsapp}`, c?.email && `email ${c.email}`].filter(Boolean);
  return parts.length ? `Run a bar? List your prices free · ${parts.join(" · ")}` : "";
}

/** The page as PDF drawing commands */
export function talkerContent({ pubName, url, contact }: TalkerInput): { stream: string; modules: number; card: number } {
  const { w, h } = A6;
  const margin = 22, max = w - margin * 2;
  const out: string[] = [];
  const text = (t: string, size: number, bold: boolean, y: number, colour: string) => {
    const x = (w - textWidth(t, size, bold)) / 2;
    out.push(`BT /${bold ? "F2" : "F1"} ${n(size)} Tf ${rgb(colour)} rg ${n(x)} ${n(y)} Td ${hex(winAnsi(t, bold).bytes)} Tj ET`);
  };
  const roundRect = (x: number, y: number, rw: number, rh: number, r: number) => {
    const k = r * 0.5523;
    out.push(`${n(x + r)} ${n(y)} m ${n(x + rw - r)} ${n(y)} l ${n(x + rw - r + k)} ${n(y)} ${n(x + rw)} ${n(y + r - k)} ${n(x + rw)} ${n(y + r)} c`,
      `${n(x + rw)} ${n(y + rh - r)} l ${n(x + rw)} ${n(y + rh - r + k)} ${n(x + rw - r + k)} ${n(y + rh)} ${n(x + rw - r)} ${n(y + rh)} c`,
      `${n(x + r)} ${n(y + rh)} l ${n(x + r - k)} ${n(y + rh)} ${n(x)} ${n(y + rh - r + k)} ${n(x)} ${n(y + rh - r)} c`,
      `${n(x)} ${n(y + r)} l ${n(x)} ${n(y + r - k)} ${n(x + r - k)} ${n(y)} ${n(x + r)} ${n(y)} c h f`);
  };

  out.push("/Sh0 sh");                                                        // the K lager gradient, top to bottom
  let y = h - margin - 14;
  text("PINT TRADER", 10, true, y, "#FFB81C");                                // amber on the dark top: 9:1
  const name = fit(pubName, 15, 10, true, max, 2);
  y -= 30;
  for (const l of name.lines) { text(l, name.size, true, y, "#FFFFFF"); y -= name.size * 1.25; }
  y -= 22;
  for (const l of wrap("Our prices are on Pint Trader", 25, true, max)) { text(l, 25, true, y, "#FFFFFF"); y -= 29; }

  const headlineFloor = y + 29 - 6;                                           // under the last headline line

  // from the bottom up: the contact line (two lines: what, then how), the site, "Scan to check or report one"
  const line = contactLine(contact);
  const contactLines = line ? ["Run a bar? List your prices free", ...wrap(line.split(" · ").slice(1).join(" · "), 7.5, false, max)] : [];
  let fy = margin;
  for (const l of [...contactLines].reverse()) { text(l, 7.5, false, fy, "#FFFFFF"); fy += 9.5; }
  const siteY = contactLines.length ? fy + 8 : margin + 10;
  text(url.replace(/^https:\/\//, "").replace(/\/?#.*$/, ""), 8.5, false, siteY, "#FFFFFF");
  const scanY = siteY + 17;
  text("Scan to check or report one", 15, true, scanY, "#FFFFFF");

  // the QR on a white card in the space between, as big as fits (up to 176 pt, about 62 mm), dark squares with a
  // quiet border
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  const count = qr.getModuleCount();
  const floor = scanY + 16, room = headlineFloor - 14 - floor;
  const card = Math.min(176, room), pad = card * 0.07, cell = (card - pad * 2) / count;
  const cx = (w - card) / 2, cy = floor + (room - card) / 2;
  out.push(`${rgb("#FFFFFF")} rg`);
  roundRect(cx, cy, card, card, 16);
  out.push(`${rgb("#1A0F05")} rg`);
  let modules = 0;
  for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) {
    if (!qr.isDark(r, c)) continue;
    modules++;
    out.push(`${n(cx + pad + c * cell)} ${n(cy + card - pad - (r + 1) * cell)} ${n(cell + 0.05)} ${n(cell + 0.05)} re`);
  }
  out.push("f");
  return { stream: out.join("\n"), modules, card };
}

/** The whole PDF file */
export function tableTalkerPdf(input: TalkerInput): Uint8Array {
  const { w, h } = A6;
  const { stream } = talkerContent(input);
  const title = winAnsi(`Pint Trader table talker: ${input.pubName}`, false).bytes;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> /Shading << /Sh0 7 0 R >> >> /Contents 4 0 R >>`,
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    // #2A1706 at the top, #8A4A08 at 45%, #AC600B at the bottom (the --k-glass-bg tokens in k.css)
    `<< /ShadingType 2 /ColorSpace /DeviceRGB /Coords [0 ${h} 0 0] /Extend [true true] /Function << /FunctionType 3 /Domain [0 1] /Bounds [0.45] /Encode [0 1 0 1] /Functions [` +
      `<< /FunctionType 2 /Domain [0 1] /C0 [${rgb("#2A1706")}] /C1 [${rgb("#8A4A08")}] /N 1 >> << /FunctionType 2 /Domain [0 1] /C0 [${rgb("#8A4A08")}] /C1 [${rgb("#AC600B")}] /N 1 >>] >> >>`,
    `<< /Title ${hex(title)} /Producer (Pint Trader) >>`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((o, i) => { offsets.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  // every character above is ASCII (text goes in as hex), so string positions are byte positions
  return new TextEncoder().encode(pdf);
}

/** A file name from the bar's name: pint-trader-table-talker-the-lamplighter.pdf */
export const talkerFileName = (pubName: string) =>
  `pint-trader-table-talker-${pubName.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "bar"}.pdf`;
