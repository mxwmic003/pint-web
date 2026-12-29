import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
// @ts-expect-error: a plain .mjs script, no types
import { liveGuard } from "../scripts/live-guard.mjs";

// Nothing may write to the LIVE project by accident (Michael, 11 Dec). A script that could reach live must go through
// scripts/live-guard.mjs: a dry run by default, --live plus typing LIVE to write. The browser tests write only to the
// TEST project, through e2e/env.ts, which refuses the live project's address.
const LIVE = [/uwtmahxfxkowsiihfowc/, /tailda2909\.ts\.net/, /LIVE_SUPABASE/, /liveProject/];
const SECRETS = [/SECRET_KEY/, /DB_PASSWORD/, /service_?role/];   // (written so it doesn't trip no-secrets.test.ts)

describe("scripts can't write to live by accident", () => {
  it("every script that names the live project or a secret key uses the live guard", () => {
    const offenders = readdirSync("scripts").filter((f) => f !== "live-guard.mjs").filter((f) => {
      const text = readFileSync(join("scripts", f), "utf8");
      return [...LIVE, ...SECRETS].some((re) => re.test(text)) && !/from "\.\/live-guard\.mjs"/.test(text);
    });
    expect(offenders).toEqual([]);
  });

  it("the browser tests refuse the live project, and every secret-key use gets its address from e2e/env.ts", () => {
    const env = readFileSync("e2e/env.ts", "utf8");
    expect(env).toMatch(/if \(!testRef \|\| testRef === LIVE_REF \|\| testUrl === LIVE_SUPABASE_URL\) throw new Error\("Refusing/);
    expect(env).toMatch(/if \(host === live\) throw new Error\("Refusing/);
    for (const f of readdirSync("e2e").filter((x) => x.endsWith(".ts") && x !== "env.ts")) {
      const text = readFileSync(join("e2e", f), "utf8");
      if (SECRETS.some((re) => re.test(text)) || /testPsql|\/admin\//.test(text)) {
        expect(text, f).toMatch(/from "\.\/env"|import\("\.\/env"\)/);
        expect(LIVE.some((re) => re.test(text)), `${f} names the live project`).toBe(false);
      }
    }
  });

  it("the live check stays read-only: no sign-in, no secret keys", () => {
    for (const f of ["playwright.live.config.ts", ...readdirSync("safety").map((x) => join("safety", x))]) {
      const text = readFileSync(f, "utf8");
      expect(SECRETS.some((re) => re.test(text)), f).toBe(false);
      expect(/signIn\(|storageState/.test(text), f).toBe(false);
    }
  });
});

describe("the live guard", () => {
  const quiet = { log: () => {} };
  it("is a dry run without --live", async () => {
    expect(await liveGuard({ argv: [], ask: async () => "LIVE", interactive: true, ...quiet })).toBe("dry-run");
  });
  it("writes only after --live AND typing LIVE exactly", async () => {
    expect(await liveGuard({ argv: ["--live"], ask: async () => "LIVE", interactive: true })).toBe("live");
    await expect(liveGuard({ argv: ["--live"], ask: async () => "live", interactive: true })).rejects.toThrow(/didn't type LIVE/);
    await expect(liveGuard({ argv: ["--live"], ask: async () => "", interactive: true })).rejects.toThrow(/didn't type LIVE/);
  });
  it("refuses --live with nobody at the keyboard", async () => {
    await expect(liveGuard({ argv: ["--live"], ask: async () => "LIVE", interactive: false })).rejects.toThrow(/Refusing/);
  });
});
