import { useEffect, useState } from "react";

// Appearance: System, Light or Dark (like the app's Appearance setting). Remembered on this device only.
export type Appearance = "system" | "light" | "dark";
const KEY = "appearance";

export function loadAppearance(): Appearance {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export function applyAppearance(value: Appearance): void {
  const root = document.documentElement;
  if (value === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", value);
  try { localStorage.setItem(KEY, value); } catch { /* fine */ }
  window.dispatchEvent(new Event("appearancechange"));
}

function resolved(): "light" | "dark" {
  const forced = document.documentElement.getAttribute("data-theme");
  if (forced === "light" || forced === "dark") return forced;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** "light" or "dark", following the setting and the device */
export function useResolvedTheme(): "light" | "dark" {
  const [theme, setTheme] = useState(resolved);
  useEffect(() => {
    const update = () => setTheme(resolved());
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", update);
    window.addEventListener("appearancechange", update);
    return () => {
      media.removeEventListener("change", update);
      window.removeEventListener("appearancechange", update);
    };
  }, []);
  return theme;
}

/** The app's colours as values (charts need real colours, not CSS variables) */
export function useColours() {
  const theme = useResolvedTheme();
  const read = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return {
    theme,
    text: read("--text"), muted: read("--muted"), line: read("--line"), card: read("--card"),
    up: read("--up"), down: read("--down"), accent: read("--accent"),
    ma20: theme === "dark" ? "#6FA8DC" : "#2F5D8A", ma50: theme === "dark" ? "#E69A5C" : "#B0602A",
    band: theme === "dark" ? "#A99BD6" : "#6B5B95",
  };
}
