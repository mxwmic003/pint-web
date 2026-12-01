import { supabase } from "./supabase";

// Market search, the same rule as the app (market-search branch, 1 Dec): a drink matches when its name, its
// drink_catalogue brewery or any catalogue alias contains the text, ignoring case and accents. Combined with the
// type filter (both must match).

/** "Brasserie Lefèbvre " -> "brasserie lefebvre" */
export const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export interface CatalogueInfo { brewery: string | null; aliases: string[] }
export type Catalogue = Record<string, CatalogueInfo>; // by folded drink name

export function matchesSearch(name: string, text: string, catalogue: Catalogue): boolean {
  const q = fold(text);
  if (!q) return true;
  const info = catalogue[fold(name)];
  return [name, info?.brewery ?? "", ...(info?.aliases ?? [])].some((s) => fold(s).includes(q));
}

/** Brewery and aliases for these drinks (drink_catalogue is readable by everyone) */
export async function fetchCatalogueFor(names: string[]): Promise<Catalogue> {
  if (!names.length) return {};
  const { data, error } = await supabase.from("drink_catalogue").select("name, brewery, aliases").in("name", names);
  if (error) return {};
  const out: Catalogue = {};
  for (const r of data as { name: string; brewery: string | null; aliases: string[] | null }[]) {
    out[fold(r.name)] = { brewery: r.brewery, aliases: r.aliases ?? [] };
  }
  return out;
}

/** What to say when nothing matches */
export const noMatchText = (text: string, type: string) =>
  type ? `No ${type.toLowerCase()} matches "${text.trim()}". Try All.` : `No drinks match "${text.trim()}".`;
