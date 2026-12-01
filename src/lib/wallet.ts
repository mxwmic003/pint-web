import { supabase } from "./supabase";

// The Wallet on the web: the pints you hold, READ-ONLY. Redeeming, swapping, refunds and selling on stay in the iPhone app.
// Never ask for the voucher's `code`: it's what the bar scans, so it must never reach a web page. The list below is
// every column the web may read; wallet.test.ts fails if `code` (or `*`) is ever added.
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
