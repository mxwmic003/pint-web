import { supabase } from "./supabase";
import { fromBase64 } from "./totp";

// The Wallet on the web: the pints you hold. Swapping, refunds and selling on stay in the iPhone app.
// The voucher's `code` is what the bar scans, so it's treated like a ticket: the list never asks for it (WALLET_COLUMNS
// is every column the list may read; wallet.test.ts fails if `code` or `*` is added). Only fetchVoucherCode reads it,
// for ONE pint you hold that's ready to use, when you open it to show at the bar (decided by Michael, 1 Dec, so friends
// using the web can test redeeming). Redeeming itself is the pub scanning it in the app, never the web.
export const WALLET_COLUMNS =
  "id, pub_id, drink_name, quantity, unit_price, normal_price, status, bought_at, redeem_by, redeemed_at, deal_label, payment_status, pubs(name, area)";

export interface HeldPint {
  id: string;
  pub_id: number;
  drink_name: string;
  quantity: number;
  unit_price: number;
  normal_price: number;
  status: string;
  bought_at: string;
  redeem_by: string;
  redeemed_at: string | null;
  deal_label: string | null;
  payment_status: string | null;
  pubs: { name: string; area: string | null } | null;
}

export async function fetchMyPints(): Promise<HeldPint[]> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return [];
  const { data, error } = await supabase
    .from("vouchers")
    .select(WALLET_COLUMNS)
    .eq("user_id", auth.user.id)
    .order("bought_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as HeldPint[];
}

/** One pint you hold, for Buy a pint's "In your Wallet" screen (your own only: the vouchers table's row level security) */
export async function fetchBoughtPint(id: string): Promise<HeldPint | null> {
  const { data, error } = await supabase.from("vouchers").select(WALLET_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw error;
  return data as unknown as HeldPint | null;
}

/** The pub scans this (the same text as the app's Voucher.qrText) */
export const qrText = (code: string) => `pinttrader:voucher:${code}`;

export interface PintToShow { code: string | null; status: string; redeem_by: string }

/**
 * The code for one of your pints, to show at the bar. Signed-in owner only (the vouchers table's row level security),
 * and only while it's ready to use: a used, expired or refunded pint gives no code.
 */
export async function fetchVoucherCode(id: string): Promise<PintToShow | null> {
  const { data, error } = await supabase.from("vouchers").select("code, status, redeem_by").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const usable = data.status === "active" && new Date(data.redeem_by).getTime() > Date.now();
  return { code: usable ? data.code : null, status: data.status, redeem_by: data.redeem_by };
}

/**
 * The pint's rotating-QR secret (24c): the holder only, active pints only (null for anyone else). Kept in memory for
 * this page only: a pint that changes hands gets a new secret, so it's fetched again each time the page opens.
 */
export async function fetchQrSecret(id: string): Promise<Uint8Array | null> {
  const { data, error } = await supabase.rpc("my_voucher_qr_secret", { p_voucher_id: id });
  if (error) throw error;
  return typeof data === "string" && data ? fromBase64(data) : null;
}

export async function fetchCreditBalance(): Promise<number> {
  const { data, error } = await supabase.rpc("my_credit_balance");
  if (error) return 0;
  return Number(data ?? 0);
}

// The same rules as the app's Voucher (Vouchers.swift)
export const pubName = (v: HeldPint) => v.pubs?.name ?? "Your pub";
export const total = (v: HeldPint) => v.unit_price * v.quantity;
export const saving = (v: HeldPint) => Math.max(0, (v.normal_price - v.unit_price) * v.quantity);
export const isExpired = (v: HeldPint, now = Date.now()) =>
  v.status === "expired" || (v.status === "active" && new Date(v.redeem_by).getTime() < now);
export const isUsable = (v: HeldPint, now = Date.now()) => v.status === "active" && !isExpired(v, now);

export function statusLabel(v: HeldPint, now = Date.now()): string {
  if (v.status === "redeemed") return "Redeemed";
  if (v.status === "refunded") return "Refunded";
  if (v.status === "credited") return "Turned into credit";
  if (isExpired(v, now)) return "Expired";
  return "Ready to redeem";
}
