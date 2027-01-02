import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { LIVE_SQL } from "../config";
import { loadPreferences } from "../lib/preferences";
import { fetchFriends } from "../lib/friends";
import { Toggle } from "./Toggle";
import { PintGlass } from "./k/Icon";
import {
  alertsChosen, answerOffer, OPEN_IM_HERE, closeWhatNext, dropOffer, finishTour, goToStep, hideSetup, OFFER, offerPending, openWhatNext,
  setSetupShown, setupShown, skippedAt, skipTour, startTour, TOUR_STEPS, tourDone, useTour,
} from "../lib/tour";

// The optional walkthrough (Standard §5.3), the same as the app: an offer once after the welcome, 5 steps over the real
// controls (the rest dimmed), What next?, Complete setup on Home, and Help. Nothing is sent anywhere.


export function TourHost() {
  const t = useTour();
  const { pathname } = useLocation();
  // the offer is for the first screen after the welcome: moving on without answering lets it go (no nagging)
  // (Home and / only redirect to the map, so those don't count as moving on)
  const shownAt = useRef<string | null>(null);
  const pending = offerPending() && t.running == null && !pathname.startsWith("/welcome");
  useEffect(() => {
    if (!pending) { shownAt.current = null; return; }
    if (shownAt.current == null || shownAt.current === "/home" || shownAt.current === "/") { shownAt.current = pathname; return; }
    if (pathname !== shownAt.current) dropOffer();
  }, [pending, pathname]);
  return (
    <>
      {pending && <TourOffer />}
      {t.running != null && <TourOverlay step={t.running} />}
      {t.whatNext && <WhatNext />}
    </>
  );
}

function TourOffer() {
  return (
    <section className="card tour-offer" role="region" aria-labelledby="tour-offer-title" data-testid="tour-offer">
      <h2 id="tour-offer-title">{OFFER.title}</h2>
      <p className="muted small">{OFFER.text}</p>
      <div className="button-row">
        <button type="button" className="primary" onClick={() => answerOffer(true)}>{OFFER.yes}</button>
        <button type="button" className="secondary" onClick={() => answerOffer(false)}>{OFFER.no}</button>
      </div>
    </section>
  );
}

function useRect(target: string) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useLayoutEffect(() => {
    const measure = () => setRect(document.querySelector(`[data-tour="${target}"]`)?.getBoundingClientRect() ?? null);
    measure();
    window.addEventListener("resize", measure); window.addEventListener("scroll", measure, true);
    const again = window.setTimeout(measure, 300);   // after a page that loads on demand has drawn
    return () => { window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); window.clearTimeout(again); };
  }, [target]);
  return rect;
}

function TourOverlay({ step }: { step: number }) {
  const s = TOUR_STEPS[step];
  const last = step === TOUR_STEPS.length - 1;
  const rect = useRect(s.target);
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => { card.current?.focus(); }, [step]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); skipTour(step); }
      else if (e.key === "ArrowLeft" && step > 0) { e.preventDefault(); goToStep(step - 1); }
      else if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); if (last) finishTour(); else goToStep(step + 1); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [step, last]);
  const pad = 8;
  const hole = rect ? { top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 } : null;
  // the card sits on the other half of the screen from the control it points at
  const below = hole ? hole.top + hole.height / 2 < window.innerHeight / 2 : false;
  const place = hole ? (below ? { top: hole.top + hole.height + 14 } : { bottom: window.innerHeight - hole.top + 14 }) : { top: "30%" };
  return createPortal(
    <div className="tour" data-testid="tour">
      {hole ? <div className="tour-hole" style={hole} aria-hidden="true" key={s.target} /> : <div className="tour-dim" aria-hidden="true" />}
      <div ref={card} className="card tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-title" tabIndex={-1} style={place}>
        <p className="muted tiny" aria-hidden="true">{step + 1} of {TOUR_STEPS.length}</p>
        <h2 id="tour-title"><span className="visually-hidden">Step {step + 1} of {TOUR_STEPS.length}. </span>{s.title}</h2>
        {s.sample && (
          <p className="tour-sample" data-testid="tour-sample"><PintGlass size={36} outline="#3A1F04" /> <strong>7/10 · SAMPLE · nothing is saved</strong></p>
        )}
        <p>{s.text}</p>
        <div className="button-row">
          <button type="button" className="link" onClick={() => skipTour(step)}>Skip</button>
          <span className="grow" />
          {step > 0 && <button type="button" className="secondary" onClick={() => goToStep(step - 1)}>Back</button>}
          <button type="button" className="primary" onClick={() => (last ? finishTour() : goToStep(step + 1))}>{last ? "Done" : "Next"}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** What next? (§5.3 #7): after Done or Not now, and from Help */
function WhatNext() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const go = (to: string) => { closeWhatNext(); navigate(to); };
  const here = () => { closeWhatNext(); window.dispatchEvent(new Event(OPEN_IM_HERE)); };
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") closeWhatNext(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  const items: [string, string, () => void][] = [
    ...(!session ? [["Create an account", "about 2 min", () => go("/account?create=1")] as [string, string, () => void]] : []),
    ["Find a good-value pint near you", "about 1 min", () => go("/prices")],
    ["Report a price where you are", "about 1 min", here],
    ["Try the practice market", "about 3 min", () => go(session ? "/market" : "/market/try")],
    ...(session ? [["Add a friend", "about 1 min", () => go("/friends")] as [string, string, () => void]] : []),
  ];
  return createPortal(
    <div className="sheet-backdrop" onClick={closeWhatNext}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="what-next-title" data-testid="what-next" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-body stack-s">
          <h2 id="what-next-title">What next?</h2>
          <ul className="rows">
            {items.map(([label, time, act]) => (
              <li key={label}><button type="button" className="plain-button row-between" onClick={act}>
                <strong>{label}</strong><span className="muted small">{time}</span></button></li>
            ))}
          </ul>
          <button type="button" className="secondary" onClick={closeWhatNext} autoFocus>Decide later</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Complete setup N/5 on Home (§5.3 #8): done rows ticked and struck through; ✕ hides it (Help brings it back) */
export function CompleteSetup() {
  useTour();   // redraw when the tour or the switch changes
  const { session } = useAuth();
  const friends = useQuery({ queryKey: ["friends_list"], queryFn: fetchFriends, enabled: !!session && setupShown(), staleTime: 60_000 });
  if (!setupShown()) return null;
  const rows: { label: string; time: string; done: boolean; to?: string; act?: () => void }[] = [
    { label: "Create an account", time: "2 min", done: !!session, to: "/account?create=1" },
    { label: "Pick your favourite drinks", time: "1 min", done: loadPreferences().drinks.length > 0, to: "/account/preferences" },
    { label: "Take the quick tour", time: "2 min", done: tourDone(), act: () => startTour(0) },
    { label: "Add a friend", time: "1 min", done: (friends.data?.length ?? 0) > 0, to: "/friends" },
    ...(LIVE_SQL.aiCore ? [{ label: "Choose the alerts you want", time: "1 min", done: alertsChosen(), to: "/account/alerts/choose" }] : []),
  ];
  const n = rows.filter((r) => r.done).length;
  return (
    <section className="card setup-card" aria-labelledby="setup-title" data-testid="complete-setup">
      <div className="row-between">
        <h2 id="setup-title">Complete setup {n}/{rows.length}</h2>
        <button type="button" className="link" aria-label="Hide Complete setup" onClick={hideSetup}>✕</button>
      </div>
      <div className="setup-bar" role="progressbar" aria-label="Setup" aria-valuemin={0} aria-valuemax={rows.length} aria-valuenow={n}>
        <span style={{ width: `${(n / rows.length) * 100}%` }} />
      </div>
      <ul className="rows">
        {rows.map((r) => {
          const inner = <><span aria-hidden="true">{r.done ? "✓" : "○"}</span> <span className={r.done ? "grow setup-done" : "grow"}>{r.label}</span><span className="muted small">{r.done ? "Done" : r.time}</span></>;
          return (
            <li key={r.label} className="row">
              {r.done ? <span className="row grow">{inner}</span>
                : r.to ? <Link className="link-row row grow" to={r.to}>{inner}</Link>
                : <button type="button" className="plain-button row grow" onClick={r.act}>{inner}</button>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Settings › Help, and the ? on Me */
export function HelpCard() {
  useTour();
  const at = skippedAt();
  return (
    <section className="card stack-s" aria-labelledby="help-title" data-testid="help">
      <h2 id="help-title">Help</h2>
      {at && <button type="button" className="secondary" onClick={() => startTour(at - 1)}>Carry on with the tour (step {at} of {TOUR_STEPS.length})</button>}
      <button type="button" className="secondary" onClick={() => startTour(0)}>Start the tour from the beginning</button>
      <button type="button" className="secondary" onClick={openWhatNext}>What can I do next?</button>
      <Toggle label={"Show “Complete setup” on Home"} checked={setupShown()} onChange={setSetupShown} />
    </section>
  );
}
