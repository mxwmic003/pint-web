import { useEffect, useState } from "react";

// "Add to Home Screen": Safari on iPhone only does it from the Share menu; Chrome on Android and computers offers an
// install prompt, which the browser sends once, so it's caught here at start-up and shared by the hint and Account.
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

let saved: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    saved = e as InstallPromptEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener("appinstalled", () => {
    saved = null;
    listeners.forEach((l) => l());
  });
}

/** The browser's own install prompt, when it offers one (never on iPhone) */
export function useInstallPrompt(): InstallPromptEvent | null {
  const [prompt, setPrompt] = useState(saved);
  useEffect(() => {
    const update = () => setPrompt(saved);
    listeners.add(update);
    update();
    return () => { listeners.delete(update); };
  }, []);
  return prompt;
}

/** Already opened from the Home Screen (full screen, like an app) */
export const isStandalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

/** iPhone or iPad (iPads say "Macintosh" but have a touch screen) */
export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export const isAndroid = () => /android/i.test(navigator.userAgent);
