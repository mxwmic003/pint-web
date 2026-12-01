// The six drink types, the same as the server's drink_types table and the app's DrinkTypes.swift.
// Drinks of type "Other" (wheat beers, sours...) only show under "All".
export const DRINK_TYPES = ["Lager", "Pale Ale", "Ale", "Stout", "Cider", "Alcohol-free"] as const;

/** Does this drink belong under the chosen filter? An empty filter means "All". */
export function matchesType(type: string | null | undefined, filter: string): boolean {
  return filter === "" || type === filter;
}

/** The filter buttons to show: only types that have drinks right now (and the chosen one, so it can be undone) */
export function typesToShow(available: Iterable<string | null | undefined>, selected: string): string[] {
  const have = new Set(available);
  return DRINK_TYPES.filter((t) => have.has(t) || t === selected);
}

// The choice is remembered on this device (like the app). Storage can be blocked (private mode), so never rely on it.
const KEY = "marketTypeFilter";
export function loadTypeFilter(): string {
  try {
    const saved = localStorage.getItem(KEY) ?? "";
    return saved === "" || (DRINK_TYPES as readonly string[]).includes(saved) ? saved : "";
  } catch {
    return "";
  }
}
export function saveTypeFilter(value: string): void {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    /* not saved: fine */
  }
}
