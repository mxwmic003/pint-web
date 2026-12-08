/** Which Design K look a page has (K_DESIGN.md section 4): board (lights off) for the Market and trading, plain for
 *  /admin (not part of K), glass (lights on) for everything else. Crawl and night-planning screens are glass for now
 *  but marked as their own group, so concept J can reskin them on their own later. */
export type Look = "glass" | "board" | "plain";
export function lookFor(pathname: string): Look {
  if (pathname.startsWith("/admin")) return "plain";
  if (pathname.startsWith("/market") && !pathname.startsWith("/market/news")) return "board";
  return "glass";
}
export const groupFor = (pathname: string): string | null =>
  pathname.startsWith("/crawl") || pathname.startsWith("/account/crawls") ? "night" : null;
