import { useCallback, useEffect, useState } from "react";

// Small settings remembered on this device (like the app's @AppStorage). Storage can be blocked, so never rely on it.
export function useStored(key: string, initial: boolean): [boolean, (v: boolean) => void];
export function useStored(key: string, initial: string): [string, (v: string) => void];
export function useStored<T extends string | boolean>(key: string, initial: T): [T, (v: T) => void] {
  const read = useCallback((): T => {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return initial;
      return (typeof initial === "boolean" ? raw === "true" : raw) as T;
    } catch {
      return initial;
    }
  }, [key, initial]);
  const [value, setValue] = useState<T>(read);
  useEffect(() => {
    const sync = (e: Event) => { if ((e as CustomEvent).detail === key) setValue(read()); };
    window.addEventListener("storedchange", sync);
    return () => window.removeEventListener("storedchange", sync);
  }, [key, read]);
  const set = (v: T) => {
    setValue(v);
    try { localStorage.setItem(key, String(v)); } catch { /* fine */ }
    window.dispatchEvent(new CustomEvent("storedchange", { detail: key }));
  };
  return [value, set];
}
