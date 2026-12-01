import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { isUsable, statusLabel, WALLET_COLUMNS, type HeldPint } from "./wallet";

// The web must never get a voucher's redeemable code (it's what the bar scans)
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("Wallet: no redeemable code on the web", () => {
  it("never asks for the code column, or for every column", () => {
    const columns = WALLET_COLUMNS.split(",").map((c) => c.trim());
    expect(columns).not.toContain("code");
    expect(WALLET_COLUMNS).not.toMatch(/\*|\bcode\b/);
  });

  it("only wallet.ts reads vouchers, and nothing draws a QR code", () => {
    const files = sourceFiles(join(__dirname, ".."));
    const readers = files.filter((f) => /from\(\s*["'`]vouchers["'`]\s*\)/.test(readFileSync(f, "utf8")));
    expect(readers.map((f) => f.replace(/.*\/src\//, "src/"))).toEqual(["src/lib/wallet.ts"]);
    for (const f of files) expect(readFileSync(f, "utf8")).not.toMatch(/qrcode|pinttrader:voucher|redeem_voucher/i);
  });
});

describe("Wallet: the app's rules", () => {
  const now = Date.parse("2026-12-01T12:00:00Z");
  const pint = (status: string, redeemBy: string): HeldPint => ({
    id: "x", pub_id: 1, drink_name: "Guinness", quantity: 1, unit_price: 5, normal_price: 6, status, bought_at: "2026-11-20T12:00:00Z",
    redeem_by: redeemBy, redeemed_at: null, deal_label: null, payment_status: "pretend", pubs: { name: "The Crown", area: null },
  });
  it("an active pint before its date is ready, after it is expired", () => {
    expect(isUsable(pint("active", "2026-12-10T00:00:00Z"), now)).toBe(true);
    expect(statusLabel(pint("active", "2026-12-10T00:00:00Z"), now)).toBe("Ready to redeem");
    expect(isUsable(pint("active", "2026-11-30T00:00:00Z"), now)).toBe(false);
    expect(statusLabel(pint("active", "2026-11-30T00:00:00Z"), now)).toBe("Expired");
  });
  it("labels match the app", () => {
    expect(statusLabel(pint("redeemed", "2026-12-10T00:00:00Z"), now)).toBe("Redeemed");
    expect(statusLabel(pint("credited", "2026-12-10T00:00:00Z"), now)).toBe("Turned into credit");
    expect(statusLabel(pint("refunded", "2026-12-10T00:00:00Z"), now)).toBe("Refunded");
  });
});
