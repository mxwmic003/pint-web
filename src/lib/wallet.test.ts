import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { isUsable, statusLabel, WALLET_COLUMNS, type HeldPint } from "./wallet";

// A voucher's code is what the bar scans: the list never gets it, and only fetchVoucherCode (one pint, ready to use)
// reads it. Redeeming is the pub's scan in the app, never the web.
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("Wallet: the code only for one pint you show at the bar", () => {
  it("the list never asks for the code column, or for every column", () => {
    const columns = WALLET_COLUMNS.split(",").map((c) => c.trim());
    expect(columns).not.toContain("code");
    expect(WALLET_COLUMNS).not.toMatch(/\*|\bcode\b/);
  });

  it("only wallet.ts reads vouchers; only the Show QR page draws one; nothing redeems", () => {
    const files = sourceFiles(join(__dirname, ".."));
    const rel = (f: string) => f.replace(/.*\/src\//, "src/");
    const readers = files.filter((f) => /from\(\s*["'`]vouchers["'`]\s*\)/.test(readFileSync(f, "utf8")));
    expect(readers.map(rel)).toEqual(["src/lib/wallet.ts"]);
    const codeReaders = files.filter((f) => /select\(\s*["'`][^"'`]*\bcode\b/.test(readFileSync(f, "utf8")));
    expect(codeReaders.map(rel)).toEqual(["src/lib/wallet.ts"]);
    expect(readFileSync(join(__dirname, "wallet.ts"), "utf8").match(/\bcode\b[^"'`]*["'`]\)/g)?.length ?? 0).toBeLessThanOrEqual(1);
    // a pint's QR only on its own page; the only other QR is your friend code (its own prefix, never a voucher)
    expect(files.filter((f) => /qrText\(|rotatingQrText\(|fetchQrSecret\(/.test(readFileSync(f, "utf8")) && !/lib\/(totp|wallet)\.ts$/.test(f)).map(rel))
      .toEqual(["src/pages/VoucherPage.tsx"]);
    // the rotating secret is never written to storage
    for (const f of files) expect(readFileSync(f, "utf8")).not.toMatch(/(localStorage|sessionStorage|indexedDB)[^\n]*secret/i);
    expect(files.filter((f) => /<QrCode/.test(readFileSync(f, "utf8"))).map(rel).sort()).toEqual(["src/components/TwoStepGate.tsx", "src/pages/FriendsPage.tsx", "src/pages/PortalPages.tsx", "src/pages/VoucherPage.tsx"]);
    // the portal's two QRs: the authenticator set-up link and a staff invite code, never a pint
    expect(readFileSync(join(__dirname, "../components/TwoStepGate.tsx"), "utf8")).toMatch(/<QrCode text=\{enrollment\.uri\}/);
    expect(readFileSync(join(__dirname, "../pages/PortalPages.tsx"), "utf8")).toMatch(/<QrCode text=\{invite\.code\}/);
    expect(readFileSync(join(__dirname, "../pages/FriendsPage.tsx"), "utf8")).toMatch(/<QrCode text=\{FRIEND_CODE_QR_PREFIX \+/);
    for (const f of files) expect(readFileSync(f, "utf8")).not.toMatch(/redeem_voucher|redeem-pint/i);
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
