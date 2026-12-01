import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// The website is public: only publishable keys may appear (CLAUDE.md). This fails the build if a secret slips in.
const forbidden = [
  /sk_(live|test)_[A-Za-z0-9]{8,}/,        // Stripe secret key
  /rk_(live|test)_[A-Za-z0-9]{8,}/,        // Stripe restricted key
  /whsec_[A-Za-z0-9]{8,}/,                 // Stripe webhook secret
  /sb_secret_[A-Za-z0-9_-]{8,}/,           // Supabase secret key
  /service_role/,                          // Supabase service-role key or name
  /sk-ant-[A-Za-z0-9-]{8,}/,               // Anthropic key
  /0x4AAAAAA[A-Za-z0-9_-]{20,}/,           // a Turnstile SECRET key is longer than the site key
];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (["node_modules", "dist", ".git"].includes(name)) return [];
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

describe("no secrets in the website", () => {
  it("has only publishable keys", () => {
    const self = "no-secrets.test.ts";
    const hits = files(".")
      .filter((f) => !f.endsWith(self) && /\.(ts|tsx|js|json|html|yml|md|css|webmanifest)$/.test(f))
      .flatMap((f) => forbidden.filter((re) => re.test(readFileSync(f, "utf8"))).map((re) => `${f}: ${re}`));
    expect(hits).toEqual([]);
  });
});
