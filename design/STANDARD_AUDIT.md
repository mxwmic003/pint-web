# pint-web against the Enzula Design Standard (audit, 23 Dec 2026)

Audit only: no screen has changed. Checked against `ENZULA_DESIGN.md` v1 (23 Dec) and `design/K_DESIGN.md`, by reading
the code on main (`a6668fa`, the 23 Dec release with the new navigation). Chat 2 is auditing the app the same way; the
two are compared in `CHAT_INBOX.md` so app and web fixes match. **WEB ONLY** marks items that only apply to a website
(§6, §9.3 and a few others).

Key: ✅ meets · 🟡 partly · ❌ missing · ⚔️ conflicts with Design K (see K_DESIGN.md "Deliberate exceptions").

## Missing, ranked by impact on the "sleek, high-end" feel

| # | What | Standard | Size | Notes |
|---|---|---|---|---|
| 1 | **Skeleton handoff** for lists and cards (the pour stays for the first load and Welcome) | §5.1 #5, §5.2.9, §8 | 1–2 sessions | Every screen now swaps a centred pour for the real content, so the page jumps. Biggest single "crafted vs. built" difference |
| 2 | **Emojis as icons** (📍 Find, 🍻 Plan a crawl, 👥, 📊, 👑, 🍺 in buttons, chips and headings) → one drawn icon set in the text's weight | §3, §8 | 1–2 | We already draw our own (`KIcons.tsx`, the mug); extend it. Feature chips' emojis (♿, ⚽) can stay as content |
| 3 | **Motion tokens** (micro 180 ms, standard 280 ms, exit 150 ms, one easing) used everywhere | §5 table | 0.5 | Today: ad hoc `.1s`–`.2s`, `1s`, default `ease` |
| 4 | **Tap pill glide** on every segmented control (List / Map, Market ranges, Sign in / Create account, Features) | §5.1 #4 | 0.5 | The highlight jumps today |
| 5 | **Button to progress → tick** for submit, upload and pay (Report a price, menu photo, bid, sign-up) plus **checkmark draw** on success | §5.1 #6, #18 | 1 | Today: the button greys out, then a text line appears |
| 6 | **Toast stack with Undo** for every confirmation | §5.1 #16 | 1 | Only Pour-to-rate has "Saved 7/10 · Undo"; elsewhere a status line |
| 7 | **Expand the same element**: a pub card or pin grows into the pub page | §5.2.2 | 1 | View Transitions are already wired for "lights dim" |
| 8 | **Number odometer** off the Market: Home portfolio, Wallet, Pint Index, Price Scout points | §5.1 #12 | 0.5 | `FlipDigits` exists (Market only) |
| 9 | **Toggle squash** | §5.1 #1 | 0.25 | Our toggle slides a plain knob |
| 10 | **Concentric radii** (inner = outer − padding) | §4 | 0.5 | Cards 24, buttons in them 16, chips 12/14: set by eye |
| 11 | **Masked edges** on the ticker and chip rows | §4 | 0.25 | Hard cut today |
| 12 | **Dark depth**: raised surfaces lighter + 1 px top highlight | §2.5 | 0.5 | Stout cards are cream at low alpha; no top highlight |
| 13 | **OKLCH** tokens and `in oklch` gradients; borders as ink at low alpha on light surfaces | §2.3, §2.4 | 1 | Tokens are hex/rgba; `color-mix` is `in srgb`. Glass borders are already white alpha |
| 14 | Smaller patterns: origin-aware menus, swipe actions + delete collapse (Wallet, Friends), avatar fan-out (Friends here now), liquid heart (save a pub), search expand, dark mode wipe, drag lift (crawl stops), stage the focus, rubber band | §5.1 #7, 8, 10, 11, 14, 15, 17, 20; §5.2.4, 6 | 2–3 in all | Add as each screen is touched |
| 15 | **Pulse to confirm** on all buttons | §5.2.1 | 0.25 | Me cards already press to .98; buttons don't |

### Launch items missing (not "sleek", but needed before showing it widely)

| What | Standard | Depends on | App too? |
|---|---|---|---|
| **Privacy policy** page, linked from Welcome, sign-up and Me › Settings | §9.1.1 | lawyer, privacy wording | Yes, the app has none either |
| **Terms and conditions** | §9.1.2 | lawyer | Yes |
| **Business details** (Enzula Ltd, company number, registered address, contact) | §9.1.17 | Michael | Yes |
| **Cookie policy and consent**: the site uses browser storage, not tracking cookies; Turnstile and Sentry may set or read some. Lawyer to confirm whether a banner is needed or a notice is enough | §9.1.3–4, 8–9 | lawyer | **WEB ONLY** (banner) |
| **Refund policy** (before real-money buying opens) | §9.1.5 | lawyer, money | Yes |
| **Captcha on**: Turnstile tokens are sent, but Supabase's captcha switch is off until the app sends tokens too | §9.2 | app | Yes (one switch) |
| **Spend caps and budget alerts** (Supabase, GitHub Pages bandwidth, Claude/OpenAI, Stripe) | §9.2 | Michael's dashboards | Yes |
| **`/llms.txt`, a plain Markdown "what Pint Trader is", and schema.org data** (Organization, WebApplication, FAQ) | §9.3 | none | **WEB ONLY** |
| **Landing page effect**: one hero effect, the split-flap headline, on `list-your-prices.html` (the pubs' page) | §6.9, §5.1 #3 magnetic button | none | **WEB ONLY** |

## Already met

- **Principles:** one shared look on app and web, word for word (§1.9, parity tests); light and dark both designed
  (lager light, stout dark) with System / Light / Dark in Settings (§1.7); features unlock when the app knows enough,
  never as a reward, no streaks (§1.6, progression 46a); signature moments are the split-flap name and the pour (§1.3).
- **Colour:** named tokens in CSS custom properties for glass, board, text, up/down (§2.1, about 80); **contrast
  tested, not eyeballed** (`src/lib/kContrast.test.ts` + `e2e/contrast.spec.ts`, axe-core; §2.6); dark text on white
  surfaces (§2.6); glass borders are white at low alpha (§2.4, glass only).
- **Type:** Archivo + Space Mono, **self-hosted** (`@fontsource`), never from Google (§3); no Lucide (custom `KIcons`,
  our own mug drawing; §3); plain English, matched to the app.
- **Shape and layout:** `100dvh` on full-height screens (§4); bottom padding so the Ask bubble and tab bar never cover
  the last row (§4); Me cards tappable as a whole (§4); 44 px targets (§5.2.7).
- **Motion:** Reduce Motion turns off the flaps, pour, bubbles, ticker and crossfades (§1.8, §5); Reduce Transparency
  gives solid fills (K §6); the "lights dim" crossfade uses View Transitions with a fallback (§5.2.2's tooling);
  split-flap name and Market digit flips (§5.1 #12, #13); Pour-to-rate's "Saved 7/10 · Undo" (§5.1 #16).
- **Accessibility:** visible focus rings on glass and board (§9.1.13), labels on every control and the map pins'
  spoken labels (§9.1.11, 14), colour never the only signal (arrows, text badges).
- **Launch and security (§9):** RLS on every table with tests that B and visitors see none of A's rows
  (`e2e/security.spec.ts`; §9.2); no secrets in the repo (`no-secrets.test.ts`; §9.2); location never leaves the browser
  (tested; §9.1.7); no fake reviews, no made-up numbers (§9.1.15–16); data sources and licences credited on About
  (§9.1.18); Content Security Policy in `vite.config.ts`.

## Conflicts with Design K (kept or to decide; recorded in K_DESIGN.md)

- **Liquid glass** (§8): kept, it is the "lights on" half of K.
- **Green / red price colours** (§8 "neon"): kept, trading convention with arrows.
- **Pour as the only loader** (§5.1 #5): to decide; proposal in row 1 above.
- **Name and pour repeating every 20 s on Home; bubbles on every glass screen** (§1.3): to decide.
- **Coloured left stripe** on the bounty and new-city banners (§8): to decide; easy to replace with a small amber badge.
- **Appearance labels** System / Light / Dark vs the Standard's Auto / Day / Night (§1.7): to decide with the app.
- **Screenshots folder** `design/k-screenshots/` vs `design/screenshots/` (§0): kept.
- **"—" for an empty stat** (§3): to decide ("No data yet").
