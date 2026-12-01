# Pint Trader web (pint-web)

The web version of the Pint Trader iPhone app: the whole app except buying and redeeming real pints.
Published at https://mxwmic003.github.io/pint-web/ by GitHub Actions on every push to `main`.
The app lives in the `PinTrader` repo and the backend (Supabase SQL, Edge Functions) in `pint-scraper`.
**This repo is public:** nothing private goes in it (no personal details, no secrets, no unpublished business plans).

## How to work here

Follow the working style in the app repo's CLAUDE.md (plain-English explanations, whole files for anything pasted,
realistic time estimates, commit messages and a "For the docs" note at the end of each step, a batched checklist,
never commit, push, deploy or run SQL against the real database without the founder's OK).
Read `ROADMAP.md` in the app repo at the start of each session (row 18 is the web plan).

## Build, test, run

```bash
npm ci           # install exactly what package-lock.json says
npm run dev      # local site at http://localhost:5173/pint-web/
npm test         # unit tests (Vitest), including the no-secrets check
npm run build    # type-check + production build into dist/
```

## Tech

React 19 + TypeScript + Vite 7, hash routing (`#/sign-in`, because GitHub Pages only serves real files),
TanStack Query for loading server data, Supabase JS (PKCE sign-in), Cloudflare Turnstile on sign-in and sign-up,
Sentry (only downloaded when `SENTRY_DSN` is set as a GitHub repo variable), Lightweight Charts (with TradingView's
small logo, which its licence asks for). Planned: MapLibre + OpenFreeMap tiles (map), Playwright (browser tests).

- `src/config.ts`: the public keys (the only place keys may live) and `CAPTCHA_REQUIRED` (false while Supabase's
  captcha switch is off). On `npm run dev` Turnstile uses Cloudflare's test key, which always shows and passes.
- `src/lib/sim.ts`: every practice-market server call (same functions as the app's SimData.swift and Trading.swift).
- `src/lib/indicators.ts`: Pro chart maths, a copy of the app's Indicators.swift. `indicators.test.ts` checks it
  against `fixtures/indicators-from-app.json`, made by running the app's Swift code. If the Swift maths changes,
  regenerate the fixture the same way.
- `src/lib/`: also sign-in state (`auth.tsx`), formatting (`format.ts`, same wording as the app), Turnstile,
  monitoring (Sentry, scrubbed; `sendFeedback` for Report a bug), appearance (`theme.ts`), small settings (`stored.ts`).
- `src/components/Layout.tsx`: the tab bar (Prices, Market, Map, Account, like the app; Wallet is app-only).
  `src/components/charts/`: Lightweight Charts (price, Pro charts, performance) and an SVG depth chart.
- `src/pages/`: Market (practice market, leaderboard, weekend cup, live trades), Drink (charts, order book, trade
  ticket), Portfolio, News and Story (cheers, comments), Account (sign in, leaderboard name, settings), Coming soon.
  Pages with charts load on demand (`lazy` in `main.tsx`) to keep the first download small.
- `src/styles.css`: the app's colours as CSS variables, light and dark (device setting, or forced by `data-theme`).

## Rules that must never be broken

- **Only publishable keys:** the Supabase URL and publishable key, the Turnstile *site* key and the Sentry DSN.
  Never a Supabase secret/service-role key, Stripe key, Turnstile secret key or Anthropic key. `src/no-secrets.test.ts`
  fails the build if one appears.
- **All rules live on the server** (row level security and database functions), shared with the app. The website only
  calls the same functions the app calls; never put game, price or privacy logic only in TypeScript.
- **No real money:** no Stripe, no buying or redeeming pints, no Wallet vouchers. Deals say "buy in the app".
- Account ids never reach the page: use the functions that return names and `is_me` instead.
- Turnstile tokens go with every sign-in and sign-up. Supabase's captcha switch stays OFF until the iPhone app sends
  tokens too (it's one switch for both; agreed 1 Dec).
- Keep the Content Security Policy in `vite.config.ts` up to date when adding a new outside service.
- Credit OpenStreetMap wherever pub data or maps show. Never encourage drinking more.
- Every screen works in light and dark mode, at phone width (16px side margins, no sideways scrolling).
