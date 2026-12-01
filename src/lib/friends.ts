import { supabase } from "./supabase";

// Friends and check-ins (the app's FriendsData.swift; server rules in 17a/17b-friends.sql). Every rule (who sees what,
// blocks, pauses, delays, limits) is on the server. The web only ever sees usernames, never an account id or email.

export interface FriendsMe {
  set_up: boolean;
  username?: string | null;
  username_changeable_at?: string | null;
  requests_from?: "anyone" | "code_only" | null;
  sharing_paused?: boolean | null;
  delay_minutes?: number | null;
  default_audience?: Audience | null;
  friend_code?: string | null;
  friend_code_expires_at?: string | null;
  friends?: number | null;
  requests_in?: number | null;
  new_cheers?: number | null;
  problem?: string | null;
}
export interface FriendFound { username: string; relation: "you" | "friends" | "requested" | "requested you" | "none" }
export interface FriendRow { username: string; close: boolean; since: string; here_pub_id: number | null; here_pub: string | null; here_at: string | null }
export interface FriendRequestRow { username: string; direction: "in" | "out"; sent_at: string }
export interface FeedItem {
  check_in_id: number; username: string; pub_id: number; pub: string; area: string | null; note: string | null;
  checked_in_at: string; here_now: boolean; cheered: boolean;
}
export interface MyCheckIn {
  check_in_id: number; pub_id: number; pub: string; area: string | null; note: string | null; audience: Audience;
  checked_in_at: string; here_now: boolean; cheered_by: string[];
}
export interface FriendsHerePin { pub_id: number; pub: string; latitude: number; longitude: number; usernames: string[] }
export interface BlockedRow { username: string; since: string }

export type Audience = "friends" | "close" | "only_me";
export const AUDIENCES: { value: Audience; title: string; icon: string }[] = [
  { value: "friends", title: "Friends", icon: "👥" },
  { value: "close", title: "Close friends", icon: "⭐" },
  { value: "only_me", title: "Only me", icon: "🔒" },
];
export const audienceTitle = (a: string) => AUDIENCES.find((x) => x.value === a)?.title ?? a;

/** A friend code QR says this, so a scanner can tell it from a pint's QR code (the app's friendCodeQRPrefix) */
export const FRIEND_CODE_QR_PREFIX = "pinttrader-friend:";
/** "7F3A9C21B0" -> "7F3A9-C21B0" */
export const friendCodeShown = (code: string | null | undefined) =>
  code && code.length === 10 ? `${code.slice(0, 5)}-${code.slice(5)}` : code ?? "";

async function call<T>(name: string, params?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, params);
  if (error) throw error;
  return data as T;
}

export const fetchFriendsMe = () => call<FriendsMe>("friends_me");
export const friendsSetUp = (username: string, adult: boolean) => call<FriendsMe>("friends_set_up", { p_username: username, p_adult: adult });
export const friendsChangeUsername = (username: string) => call<FriendsMe>("friends_change_username", { p_username: username });
export const friendsUpdateSettings = (s: { requestsFrom?: string; sharingPaused?: boolean; delayMinutes?: number; defaultAudience?: string }) =>
  call<FriendsMe>("friends_update_settings", {
    p_requests_from: s.requestsFrom ?? null, p_sharing_paused: s.sharingPaused ?? null,
    p_delay_minutes: s.delayMinutes ?? null, p_default_audience: s.defaultAudience ?? null,
  });
export const friendsNewCode = () => call<FriendsMe>("friends_new_code");
export async function friendsFind(username: string): Promise<FriendFound | null> {
  return (await call<FriendFound[]>("friends_find", { p_username: username }))[0] ?? null;
}
/** Answers: sent, friends, already friends, already sent (problems come back as errors with the server's words) */
export const friendsRequest = (by: { username?: string; code?: string }) =>
  call<string>("friends_request", { p_username: by.username ?? null, p_code: by.code ?? null });
export const friendsRespond = (username: string, accept: boolean) => call<string>("friends_respond", { p_username: username, p_accept: accept });
export const friendsCancelRequest = (username: string) => call<void>("friends_cancel_request", { p_username: username });
export const friendsRemove = (username: string) => call<void>("friends_remove", { p_username: username });
export const friendsBlock = (username: string) => call<void>("friends_block", { p_username: username });
export const friendsUnblock = (username: string) => call<void>("friends_unblock", { p_username: username });
export const fetchBlocked = () => call<BlockedRow[]>("friends_blocked");
export const friendsSetClose = (username: string, close: boolean) => call<void>("friends_set_close", { p_username: username, p_close: close });
export const fetchFriends = () => call<FriendRow[]>("friends_list");
export const fetchFriendRequests = () => call<FriendRequestRow[]>("friends_requests");
export const checkIn = (pubId: number, note: string | null, audience: Audience) =>
  call<unknown>("check_in", { p_pub_id: pubId, p_note: note, p_audience: audience });
export const checkInLeave = () => call<number>("check_in_leave");
export const checkInDelete = (id: number) => call<void>("check_in_delete", { p_id: id });
export const checkInDeleteAll = () => call<number>("check_in_delete_all");
export const fetchFriendsFeed = (limit = 100) => call<FeedItem[]>("friends_feed", { p_limit: limit });
export const fetchMyCheckIns = (limit = 200) => call<MyCheckIn[]>("my_check_ins", { p_limit: limit });
export const checkInCheer = (id: number, on: boolean) => call<void>("check_in_cheer", { p_check_in_id: id, p_on: on });
export const checkInReport = (id: number, reason: string | null) => call<void>("check_in_report", { p_check_in_id: id, p_reason: reason });
export const friendsInboxSeen = () => call<void>("friends_inbox_seen");
export const fetchFriendsHereMap = () => call<FriendsHerePin[]>("friends_here_map");
export const friendsLeave = () => call<void>("friends_leave");

/** The friend-request answer in words (the app's FindFriendView) */
export function requestAnswer(answer: string): string {
  switch (answer) {
    case "friends": return "You're now friends.";
    case "already friends": return "You're already friends.";
    case "already sent": return "You've already sent a request.";
    default: return "Request sent.";
  }
}
