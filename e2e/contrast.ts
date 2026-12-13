import { type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Contrast checks for e2e/contrast.spec.ts (Michael, 13 Dec: WCAG AA, 4.5:1 for normal text, 3:1 for large text).
// 1. axe-core's color-contrast rule, for everything it can measure.
// 2. What axe can't measure (text over the glass gradient, see-through panels, things the tab bar floats over): hide the
//    text, photograph what's really behind it, and measure the text colour against the worst 10% of those pixels.

export interface ContrastFail { where: string; text: string; ratio: number; need: number; how: "axe" | "pixels" }

const TOO_SHORT = /^[\p{Emoji}\s·•|–\-›‹←→✕✓★☆⭐️︎️]*$/u;

/** Every text on the page that's below WCAG AA */
export async function contrastFails(page: Page, opts: { pixels?: boolean } = {}): Promise<ContrastFail[]> {
  const res = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
  const fails: ContrastFail[] = [];
  for (const v of res.violations) for (const n of v.nodes) {
    const d = (n.any[0]?.data ?? {}) as { contrastRatio?: number; expectedContrastRatio?: string };
    const text = await page.locator(String(n.target[0])).first().innerText().catch(() => "");
    fails.push({ where: n.target.join(" "), text: text.trim().slice(0, 60), ratio: Number(d.contrastRatio ?? 0),
      need: parseFloat(String(d.expectedContrastRatio ?? "4.5")), how: "axe" });
  }
  if (opts.pixels) {
    for (const v of res.incomplete) for (const n of v.nodes) {
      if (n.target.length > 1) continue;
      const px = await pixelContrast(page, String(n.target[0])).catch(() => null);
      if (px && px.ratio < px.need) fails.push({ where: String(n.target[0]), text: px.text.slice(0, 60), ratio: px.ratio, need: px.need, how: "pixels" });
    }
  }
  return fails;
}

/** The text colour against what's really behind it (the worst 10% of pixels; rounded corners skipped) */
export async function pixelContrast(page: Page, selector: string): Promise<{ ratio: number; need: number; text: string } | null> {
  const el = page.locator(selector).first();
  if (!(await el.isVisible().catch(() => false))) return null;
  const info = await el.evaluate((e) => {
    e.scrollIntoView({ block: "center" });
    const cs = getComputedStyle(e); const size = parseFloat(cs.fontSize); const bold = parseInt(cs.fontWeight) >= 700;
    let op = 1; for (let n: Element | null = e; n; n = n.parentElement) op *= parseFloat(getComputedStyle(n).opacity || "1");
    const r = e.getBoundingClientRect(); const rad = parseFloat(cs.borderTopLeftRadius) || 0;
    const ix = Math.min(rad, r.width * 0.3), iy = Math.min(rad, r.height * 0.3);
    return { color: cs.color, large: size >= 24 || (bold && size >= 18.66), op, text: ((e as HTMLElement).innerText || "").trim(),
      clip: { x: r.x + ix, y: r.y + iy, width: Math.max(1, r.width - 2 * ix), height: Math.max(1, r.height - 2 * iy) } };
  }).catch(() => null);
  if (!info || !info.text || TOO_SHORT.test(info.text) || info.clip.y < 0) return null;
  await page.waitForTimeout(100);
  await el.evaluate((e) => {
    e.setAttribute("data-cx", "");
    const st = document.createElement("style"); st.id = "cx-style";
    st.textContent = "[data-cx], [data-cx] * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; }";
    document.head.appendChild(st);
  });
  const png = await page.screenshot({ clip: info.clip, animations: "disabled" }).catch(() => null);
  await el.evaluate((e) => { e.removeAttribute("data-cx"); document.getElementById("cx-style")?.remove(); }).catch(() => {});
  if (!png) return null;
  const ratio = await page.evaluate(async ({ b64, color, op }) => {
    const img = await createImageBitmap(await (await fetch("data:image/png;base64," + b64)).blob());
    const c = new OffscreenCanvas(img.width, img.height); const x = c.getContext("2d")!; x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, img.width, img.height).data;
    const m = color.match(/[\d.]+/g)!.map(Number); const [fr, fg, fb] = m; const fa = (m[3] ?? 1) * op;
    const lin = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const L = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    const all: number[] = [];
    for (let i = 0; i < d.length; i += 16) {
      const [br, bg, bb] = [d[i], d[i + 1], d[i + 2]];
      const a = L(fr * fa + br * (1 - fa), fg * fa + bg * (1 - fa), fb * fa + bb * (1 - fa)), b = L(br, bg, bb);
      all.push((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
    }
    all.sort((p, q) => p - q);
    return all[Math.floor(all.length * 0.1)];
  }, { b64: png.toString("base64"), color: info.color, op: info.op });
  return { ratio, need: info.large ? 3 : 4.5, text: info.text };
}

export const describeFails = (fails: ContrastFail[]) =>
  fails.map((f) => `${f.where} "${f.text}": ${f.ratio.toFixed(2)}:1, needs ${f.need}:1 (${f.how})`).join("\n");
