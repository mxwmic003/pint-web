// A pub card that grows into its pub page (Enzula Design Standard §5.2 "expand the same element"; the app's
// matchedGeometryEffect). With the View Transitions API the tapped card and the pub page's header share the name
// "pub-card", so the browser grows one into the other; Back shrinks the page into the same card again. Browsers
// without it get a short crossfade (.pub-enter); Reduce Motion gets no movement (k.css). Only the tapped card gets the
// name, so a pub shown twice on one screen (Home) can't clash.
import { useLayoutEffect, useRef } from "react";
import { Link, useLocation, useViewTransitionState, type LinkProps } from "react-router";
import type { QueryClient } from "@tanstack/react-query";
import type { Pub } from "../lib/pubs";

export const PUB_CARD = "pub-card";
export const viewTransitions = () => typeof document !== "undefined" && "startViewTransition" in document;
if (typeof document !== "undefined" && !viewTransitions()) document.documentElement.dataset.noVt = "1";   // the crossfade instead

// the pub whose page is open (or was last), so Back can find its card again; and whether Back is going there now
let lastPub: number | null = null;
let backTo: number | null = null;

/** The pub page's Back link calls this just before going back */
export function shrinkingBack(pubId: number) { backTo = pubId; }

export function PubLink({ pubId, to, onClick, ...rest }: Omit<LinkProps, "to"> & { pubId: number; to?: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const target = to ?? `/prices/pub/${pubId}`;
  const { pathname } = useLocation();
  const backing = useViewTransitionState(pathname);   // a transition is coming to this screen (Back from the pub)
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (backing && backTo === pubId) { el.style.viewTransitionName = PUB_CARD; backTo = null; }
    else if (!backing && el.style.viewTransitionName) el.style.viewTransitionName = "";
  }, [backing, pubId]);
  return (
    <Link ref={ref} to={target} viewTransition={viewTransitions()} {...rest}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented) return;
        lastPub = pubId;
        // only this card, and only for this one change of screen
        document.querySelectorAll<HTMLElement>(`[style*="view-transition-name"]`).forEach((x) => { if (x.style.viewTransitionName === PUB_CARD) x.style.viewTransitionName = ""; });
        e.currentTarget.style.viewTransitionName = PUB_CARD;
      }} />
  );
}

/** The pub page's header: the other end of the grow (named only while it's the pub that was tapped, or Back from it) */
export function usePubCardName(pubId: number): React.CSSProperties | undefined {
  const going = useViewTransitionState(`/prices/pub/${pubId}`);
  return going && lastPub === pubId ? { viewTransitionName: PUB_CARD } : undefined;
}

/** The pub as a list already has it, so its page can show at once (and the card has something to grow into) */
export function pubFromCache(qc: QueryClient, id: number): Pub | undefined {
  for (const q of qc.getQueryCache().getAll()) {
    const d = q.state.data;
    if (!Array.isArray(d)) continue;
    const hit = d.find((x): x is Pub => !!x && typeof x === "object" && (x as Pub).id === id && Array.isArray((x as Pub).drinks) && "latitude" in x);
    if (hit) return hit;
  }
  return undefined;
}

