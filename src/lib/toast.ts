// One toast stack for every confirmation (Enzula Design Standard §5.1 #16; the app's KToast): "Saved 7/10 · Undo",
// "Copied", "Saved ✓" and the rest. New toasts stack behind each other like cards, newest in front, and the stack opens
// out while the pointer is on it, it has keyboard focus, or after a tap. Each goes after 5 s (paused while the stack is
// open), at most 3 at once (the oldest goes first). Toasts with the same key replace each other ("Saved 7/10" then
// "Saved 8/10" is one toast). Screen readers hear `said` (or the text) once; pass said: null when the screen already
// says it some other way (the pour glass has its own "Saved, 7 out of 10").
import { useSyncExternalStore } from "react";

export interface ToastAction { label: string; run: () => void | Promise<void> }
export interface ToastInput {
  text: string;
  action?: ToastAction;
  key?: string;
  said?: string | null;
  ms?: number;
  testid?: string;
  onClose?: () => void;
}
export interface Toast extends ToastInput { id: number; leaving: boolean }

export const TOAST_MS = 5000;
export const TOAST_MAX = 3;

let toasts: Toast[] = [];
let said = "";
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Show a toast; returns its id (for dismissToast). */
export function toast(input: ToastInput | string): number {
  const t: ToastInput = typeof input === "string" ? { text: input } : input;
  const id = nextId++;
  const same = t.key ? toasts.find((x) => x.key === t.key && !x.leaving) : undefined;
  if (same) toasts = toasts.filter((x) => x !== same);   // replaced in place: no second onClose for it
  toasts = [...toasts, { ...t, id, leaving: false }];
  const live = toasts.filter((x) => !x.leaving);
  if (live.length > TOAST_MAX) live.slice(0, live.length - TOAST_MAX).forEach((x) => dismissToast(x.id));
  if (t.said !== null) said = `${t.said ?? t.text}${said.endsWith("​") ? "" : "​"}`;   // a change, even if the words repeat
  emit();
  return id;
}

/** Start a toast going (it fades out, then the Toaster removes it). */
export function dismissToast(id: number) {
  const t = toasts.find((x) => x.id === id);
  if (!t || t.leaving) return;
  toasts = toasts.map((x) => (x.id === id ? { ...x, leaving: true } : x));
  emit();
  t.onClose?.();
}

/** Dismiss the live toast with this key, if there is one. */
export function dismissToastKey(key: string) {
  toasts.filter((x) => x.key === key && !x.leaving).forEach((x) => dismissToast(x.id));
}

export function removeToast(id: number) {
  toasts = toasts.filter((x) => x.id !== id);
  emit();
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useToasts = () => useSyncExternalStore(subscribe, () => toasts);
export const useToastSaid = () => useSyncExternalStore(subscribe, () => said);

/** For tests */
export function resetToasts() { toasts = []; said = ""; emit(); }
export const __peek = () => ({ toasts, said });
