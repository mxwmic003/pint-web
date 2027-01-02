import { useEffect, useState } from "react";
import { FlapText, REPLAY_MS } from "../components/k/FlapText";
import { Pint } from "../components/k/PourLoader";
import { Bubbles } from "../components/k/Bubbles";
import { KExploreIcon, KMarketIcon } from "../components/k/KIcons";
import { PintGlass } from "../components/k/Icon";
import { PopularNearYou } from "../components/Crown";
import { Navigate, useNavigate } from "react-router";
import { SignatureOpening } from "../components/SignatureOpening";
import { sampleRows } from "../lib/opening";
import { prefersLessMotion } from "../components/k/FlapText";
import { CityChip, setCityFromDevice, useGuessCity } from "../components/CityChip";
import { useCity } from "../lib/city";
import { Card, PageHeader } from "../components/PageHeader";
import { AreaPicker } from "../components/AreaPicker";
import { LearnToggle } from "../components/AiCore";
import { chooseAtWelcome, learningChosen } from "../lib/aiCore";
import { LIVE_SQL, TASTE_OPT_IN } from "../config";
import {
  DRINK_CHOICES, loadPreferences, markWelcomeDone, savePreferences, toggle, USE_CHOICES, VIBE_CHOICES, welcomeDone, type Preferences,
} from "../lib/preferences";

// Welcome and onboarding (the app's Welcome.swift, 5 Dec). The first visit to the start page shows "Welcome to Pint
// Trader London" (the city chip to change it), then "Sign up" (4 quick, skippable taps, then Create account) or
// "Continue as guest". A link someone shared (a pub, a drink) always opens straight away, never behind the welcome.
// The answers stay in this browser (never sent) and can be changed in Me > Your preferences.

/** The start page: the welcome on the first visit, Home after that */
export function StartPage() {
  return <Navigate to={welcomeDone() ? "/home" : "/welcome"} replace />;
}

export function WelcomePage() {
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const { cities, choose, city } = useCity();
  useGuessCity();

  const finish = (to: "sign-up" | "sign-in" | "guest" | "explore") => {
    markWelcomeDone();
    setCityFromDevice(cities, choose);   // the city this device is in (worked out here, never sent)
    if (to === "explore") { navigate("/map", { replace: true, state: { findMe: true } }); return; }   // finds you on the map, no sign-up
    navigate(to === "sign-up" ? "/account?create=1" : to === "sign-in" ? "/account" : "/home", { replace: true });
  };

  useEffect(() => { document.documentElement.dataset.look = "glass"; delete document.documentElement.dataset.group; }, []);

  if (asking) return <Questions onDone={() => finish("sign-up")} />;
  // The signature opening (§5.4) fills the first screen; "Let's begin" brings up the welcome's choices below it
  const begin = () => {
    document.getElementById("welcome-start")?.scrollIntoView({ behavior: prefersLessMotion() ? "auto" : "smooth", block: "start" });
    document.querySelector<HTMLButtonElement>("[data-testid=welcome-explore]")?.focus({ preventScroll: true });
  };
  return (
    <>
    <SignatureOpening rows={sampleRows(city.id)} symbol={city.currency_symbol} area={city.name} onBegin={begin} />
    <div className="welcome" data-testid="welcome" id="welcome-start">
      <Bubbles />
      <div className="welcome-body">
        <div className="welcome-hero" aria-hidden="true"><Pint size={96} once outline="#fff" repeatMs={REPLAY_MS} /></div>
        <p className="welcome-kicker">Welcome to</p>
        <h1 className="welcome-title"><FlapText text="Pint Trader" rows={["PINT", "TRADER"]} repeatMs={REPLAY_MS} /></h1>
        <ul className="welcome-hook" data-testid="welcome-hook">
          <li><KExploreIcon /><span>Find the cheapest pint near you</span></li>
          <li><PintGlass size={22} /><span>Rate a pint by pouring</span></li>
          <li><KMarketIcon /><span>Trade pints for fun</span></li>
        </ul>
        <CityChip light />
      </div>
      <div className="welcome-actions">
        <button type="button" className="welcome-primary" data-testid="welcome-explore" onClick={() => finish("explore")}>Explore pubs near me</button>
        <p className="welcome-note">No sign-up needed. Your location stays on your phone.</p>
        <div className="welcome-popular"><PopularNearYou city={city} at={null} /></div>
        <button type="button" className="welcome-guest" onClick={() => setAsking(true)}>Sign up</button>
        <button type="button" className="welcome-signin" onClick={() => finish("sign-in")}>I already have an account · Sign in</button>
      </div>
    </div>
    </>
  );
}

const TITLES = ["What will you use Pint Trader for?", "Your favourite drinks", "Your kind of pub", "Your home area"];

/** The 4 quick, skippable taps before signing up; saved in this browser as editable preferences */
function Questions({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [prefs, setPrefs] = useState<Preferences>(loadPreferences);
  const next = () => {
    savePreferences(prefs);
    if (step < 3) { setStep(step + 1); return; }
    if (LIVE_SQL.aiCore && TASTE_OPT_IN) chooseAtWelcome(learningChosen());   // AI core (47c): sent at sign-in, only if it's a yes
    onDone();
  };

  return (
    <div className="page onboarding stack" data-testid="onboarding">
      <progress value={step + 1} max={4} aria-label={`Question ${step + 1} of 4`} />
      <h1>{TITLES[step]}</h1>
      <p className="muted">{step === 3 ? "So Home can show what's near where you live. It stays in this browser." : "Pick any. It stays in this browser, and you can change it in Me."}</p>
      {step === 0 && <ChoiceGrid label={TITLES[0]} choices={USE_CHOICES} selected={prefs.uses} onChange={(uses) => setPrefs({ ...prefs, uses })} />}
      {step === 1 && <ChoiceGrid label={TITLES[1]} choices={DRINK_CHOICES} selected={prefs.drinks} onChange={(drinks) => setPrefs({ ...prefs, drinks })} />}
      {step === 2 && <ChoiceGrid label={TITLES[2]} choices={VIBE_CHOICES} selected={prefs.vibes} onChange={(vibes) => setPrefs({ ...prefs, vibes })} />}
      {step === 3 && <AreaPicker value={prefs.homeArea} onChange={(homeArea) => setPrefs({ ...prefs, homeArea })} />}
      {step === 3 && LIVE_SQL.aiCore && TASTE_OPT_IN && <LearnToggle />}   {/* AI core (47c): off until chosen */}
      <div className="row-between">
        <button type="button" className="link" onClick={next}>Skip</button>
        <button type="button" className="primary narrow" onClick={next}>{step === 3 ? "Done" : "Next"}</button>
      </div>
    </div>
  );
}

/** Tappable chips for a multiple choice */
function ChoiceGrid({ label, choices, selected, onChange }: { label: string; choices: string[]; selected: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="choice-grid" role="group" aria-label={label}>
      {choices.map((c) => {
        const on = selected.includes(c);
        return <button key={c} type="button" className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => onChange(toggle(selected, c))}>{c}</button>;
      })}
    </div>
  );
}

/** Me > Your preferences: the onboarding answers, editable any time (saved as you tap) */
export function PreferencesPage() {
  const [prefs, setPrefs] = useState<Preferences>(loadPreferences);
  const set = (p: Preferences) => { setPrefs(p); savePreferences(p); };
  return (
    <div className="stack">
      <PageHeader title="Your preferences" back="/account" backLabel="Me" />
      <Card title="What you use Pint Trader for"><ChoiceGrid label="What you use Pint Trader for" choices={USE_CHOICES} selected={prefs.uses} onChange={(uses) => set({ ...prefs, uses })} /></Card>
      <Card title="Favourite drinks"><ChoiceGrid label="Favourite drinks" choices={DRINK_CHOICES} selected={prefs.drinks} onChange={(drinks) => set({ ...prefs, drinks })} /></Card>
      <Card title="Your kind of pub"><ChoiceGrid label="Your kind of pub" choices={VIBE_CHOICES} selected={prefs.vibes} onChange={(vibes) => set({ ...prefs, vibes })} /></Card>
      <Card title="Home area">
        <AreaPicker value={prefs.homeArea} onChange={(homeArea) => set({ ...prefs, homeArea })} />
        <p className="muted small">Kept in this browser only, never sent. Later, Home uses it to show what you'd like first.</p>
      </Card>
    </div>
  );
}
