import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { MOTION } from "./motion";

// Every transition and animation in the site's CSS uses a motion token (Enzula Design Standard §5), except Design K's
// signature loops and ticks, which keep their own timing on purpose (K_DESIGN.md, deliberate exceptions).
const css = ["src/styles.css", "src/k.css", "src/nav/nav.css"].map((f) => [f, readFileSync(f, "utf8")] as const);
const K_SIGNATURES = [/k-tick 70ms/, /k-tick 60ms/, /k-pour 1\.8s/, /k-foam 1\.8s/, /k-pb 1\.8s/, /k-bub 6s/, /k-bub-down 14s/,
  /k-scroll 18s/, /stroke-dashoffset 1s linear/, /animation-duration: 400ms/];

describe("motion tokens", () => {
  const root = css[0][1];
  it("the four tokens have the Standard's values, the same as the app", () => {
    expect(root).toContain(`--motion-micro: ${MOTION.micro}ms;`);
    expect(root).toContain(`--motion-standard: ${MOTION.standard}ms;`);
    expect(root).toContain(`--motion-expressive: ${MOTION.expressive}ms;`);
    expect(root).toContain(`--motion-exit: ${MOTION.exit}ms;`);
    expect(root).toContain("--ease-standard: cubic-bezier(.2, .8, .2, 1);");
    expect(root).toContain("--ease-exit: ease-in;");
  });
  it("Reduce Motion makes them instant", () => {
    expect(root).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*:root \{ --motion-micro: 0ms; --motion-standard: 0ms; --motion-expressive: 0ms; --motion-exit: 0ms; \}/);
  });
  it("no raw durations in transitions or animations outside Design K's signatures", () => {
    const raw: string[] = [];
    for (const [file, text] of css) {
      for (const line of text.split("\n")) {
        const rule = line.match(/(transition|animation)(-duration)?\s*:\s*([^;}]+)/);
        if (!rule || /^\s*(\/\*|\*)/.test(line)) continue;
        const value = rule[3];
        if (value.trim() === "none" || value.includes("none !important")) continue;
        if (!/\d+(\.\d+)?m?s\b/.test(value.replace(/var\([^)]*\)/g, ""))) continue;   // durations only via tokens
        if (K_SIGNATURES.some((k) => k.test(line))) continue;
        raw.push(`${file}: ${line.trim()}`);
      }
    }
    expect(raw).toEqual([]);
  });
});
