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

## Working fast

The working style in the app repo's CLAUDE.md applies here too, including:

- **Day mode** (agreed 5 Dec): when Michael gives a list, work through ALL of it without waiting for him. Each item on
  its own branch (stacked on the previous unmerged branch if it depends on it); commit and push branches freely; run the
  tests at the end of each item. Don't stop to ask: make sensible decisions and list them. Only stop for: SQL on live,
  deploying to live (except publishing pint-web after its tests pass), a security or legal decision, spending money, or
  deleting data. When something needs Michael, put it on the list and carry on with the next item that doesn't depend
  on it. Finish with ONE combined list: SQL to run in order, things to test with steps, decisions, commit messages,
  "For the docs". Keep a `QUEUE.md`: if the list is finished early, start the next item in QUEUE.md.

## Design
Before any UI work, run `git -C ~/Projects/enzula-design pull` and read ~/Projects/enzula-design/ENZULA_DESIGN.md
(the Enzula Design Standard), then this repo's design/*_DESIGN.md. The project file wins where they differ.
Every UI change: tokens only (no raw colours), light + dark, Reduce Motion fallback, VoiceOver/keyboard labels,
contrast check passing, before/after screenshots in design/screenshots/.
Keep the optional walkthrough (§5.3) current whenever navigation or a main screen changes.

## Build, test, run

```bash
npm ci           # install exactly what package-lock.json says
npm run dev      # local site at http://localhost:5173/pint-web/
npm test         # unit tests (Vitest), including the no-secrets check
npm run e2e      # browser tests (Playwright) against the TEST project, never live: see e2e/README.md
npm run safety:live   # read-only visitor-safety check of the LIVE site (no sign-in, changes nothing)
npm run build    # type-check + production build into dist/
```

Every step ends with `npm test`, `npm run e2e` and `npm run build` passing. New signed-in features get an e2e test
as test accounts A and B. The browser tests never touch the live project (`--mode e2e` refuses it, and the publishing
build refuses `--mode e2e`).

## Tech

React 19 + TypeScript + Vite 7, hash routing (`#/sign-in`, because GitHub Pages only serves real files),
TanStack Query for loading server data, Supabase JS (PKCE sign-in), Cloudflare Turnstile on sign-in and sign-up,
Sentry (only downloaded when `SENTRY_DSN` is set as a GitHub repo variable), Lightweight Charts (with TradingView's
small logo, which its licence asks for), Playwright (browser tests), MapLibre with OpenFreeMap tiles (the Map; loads on
demand; its worker file is handed over with `setWorkerUrl`).

- `src/config.ts`: the public keys (the only place keys may live) and `CAPTCHA_REQUIRED` (false while Supabase's
  captcha switch is off). On `npm run dev` Turnstile uses Cloudflare's test key, which always shows and passes.
- `src/lib/sim.ts`: every practice-market server call (same functions as the app's SimData.swift and Trading.swift).
- `src/lib/indicators.ts`: Pro chart maths, a copy of the app's Indicators.swift. `indicators.test.ts` checks it
  against `fixtures/indicators-from-app.json`, made by running the app's Swift code. If the Swift maths changes,
  regenerate the fixture the same way.
- `src/lib/`: also sign-in state (`auth.tsx`), formatting (`format.ts`, same wording as the app), Turnstile,
  monitoring (Sentry, scrubbed; `sendFeedback` for Report a bug), appearance (`theme.ts`), small settings (`stored.ts`).
- `src/lib/wallet.ts`: the Wallet. `WALLET_COLUMNS` lists every voucher column the list may read; never `code`.
  Only `fetchVoucherCode` reads a code: one pint you hold, ready to use, for its "Show QR" page (`VoucherPage.tsx`,
  the app's QR text `pinttrader:voucher:<code>`). `wallet.test.ts` fails if another file reads vouchers or codes, if
  anything else draws the QR, or if anything redeems.
- `src/lib/qc.ts` + `AdminPage.tsx` (#/admin): the data QC hub (25a), admins only. The page asks `is_admin()`, but the
  server is what keeps it private: every `qc_*` function refuses anyone not in `admins` (added by SQL only, never from
  the app or web). Drinkers feed it with "Report a problem with this pub" (`report_pub`).
- `src/lib/stats.ts` + `PintStatsPage.tsx` (#/market/stats) + `components/ShareCard.tsx`: Pint Stats like the app, each
  card shareable as a 1080 × 1350 picture drawn in the browser (nothing uploaded).
- Forgot password: `sendPasswordReset` and the recovery handling in `lib/supabase.ts` (the reset link's sign-in arrives
  in the address fragment, which the PKCE client refuses, so it's read and removed before the client starts),
  `ResetPasswordPage.tsx` (#/reset-password).
- `src/lib/totp.ts`: rotating QR codes (24c): "PTQ1.<code>.<6 digits>", RFC 6238 HMAC-SHA-256, 30 s, worked out in the
  browser from `my_voucher_qr_secret` (memory only, fetched each time the pint's page opens; never stored).
- `src/lib/rewards.ts` + `PriceScoutPage.tsx`: Price Scout (points, levels, "Still £5.50?"), the same functions as
  the app's Rewards.swift. `DeleteAccountPage.tsx`: Delete my account (`account_deletion_check`, `delete_my_account`).
- `src/lib/friends.ts` + `FriendsPage.tsx` (Friends, add a friend, friend code, privacy, my check-ins, checking in)
  and `src/lib/ratings.ts` + `components/PubRatings.tsx` + `RatingsPages.tsx` (I'm here, rate a pint or the pub, My
  ratings, Best rated): the same functions as the app's FriendsData.swift and RatingsData.swift. Usernames only, never
  account ids. **Location stays in the browser:** "Near me", the check-in list and "I'm here" (within 150 m) work it
  out on the device; only the chosen pub is sent (`ratings.spec.ts` checks no request carries the coordinates).
- `src/lib/portfolio.ts`: the Portfolio drill-down (types first, then the drinks inside; like the app's PortfolioView).
  The colour belongs to the type (`--t-*` in styles.css, the app's hex values); a type's drinks are shades of it.
- `src/lib/search.ts`: Market search (name, brewery or alias, ignoring case and accents, with the type filter).
- **Pubs are always asked for in fixed grid cells** (`cellsFor` in pubs.ts, 0.02° by 0.03°, the same grid as the app),
  never a box centred on you, so a request can't give away where you are. Error reports carry no ids (`withoutIds`).
- `e2e/security.spec.ts` (session 16): signed in, A sees only A's own account id in every table that holds one and
  can't change or delete B's rows; nobody else gets A's pint codes; no request carries your coordinates.
- `LIVE_SQL` in `config.ts`: a feature whose SQL is on the test project but not yet live is set to `false` (it then shows
  only in the browser tests) and to `true` once Michael has run its file on live. All on since 2 Dec (20a, 21a, 24a, 24c).
- `src/lib/city.ts`: **the one city source.** Money (`money()`), time zone (`cityClock()`), centre and box, price limits,
  what a pint means, weather source. Reads the server's `cities()` (22a, live 2 Dec; `fromServer` maps its `_lon` and
  `whole_amounts_short` names); the built-in London row is only a fallback. Never write "London", "£", a centre point or a price limit anywhere else (city-ready for
  Cape Town, CAPE_TOWN_PLAN.md in pint-scraper; the app chat owns the city SQL).
- `src/lib/pubs.ts` (pubs, drinks, features, ratings, deals, price reports, owner tools), `filters.ts` (the app's
  PubFilter, shared by Prices and Map), `sun.ts` ("Sun's out"), `pubHooks.ts` (loading, and "Near me": the browser's
  location is asked for only on a tap and never sent).
- `src/lib/install.ts`: Add to Home Screen (the one-time hint and Account > Add to Home Screen).
- `src/components/Layout.tsx`: the tab bar (Prices, Market, Map, Wallet, Account, like the app).
  `src/components/charts/`: Lightweight Charts (price, Pro charts, performance) and an SVG depth chart.
- `src/pages/`: Market (practice market, leaderboard, weekend cup, live trades), Drink (charts, order book, trade
  ticket), Portfolio (allocation ring like the app's), News and Story (cheers, comments), Wallet (pints held; a pint's
  QR code to show at the bar), Account (sign in, leaderboard name, Friends, My ratings, Price Scout, settings, Add to Home Screen, Your pubs, Delete
  my account), Prices (list, search, filter
  sheet), Pub (menu, deals, ratings shown, report a price, What's here, quick questions), Owner (tonight, features,
  prices, deals; no Stripe, offers or market pricing), Map (bubbles, dots and price pins by zoom, like the app).
  Pages with charts load on demand (`lazy` in `main.tsx`) to keep the first download small.
- `src/styles.css`: the app's colours as CSS variables, light and dark (device setting, or forced by `data-theme`).

## Rules that must never be broken

- **Nothing writes to the live project by accident** (Michael, 11 Dec): any script that can write to live goes through
  `scripts/live-guard.mjs`: a dry run by default, `--live` AND typing `LIVE` to write, refused with no keyboard.
  `src/live-writes.test.ts` fails the build otherwise. The browser tests write only to TEST (`e2e/env.ts` refuses live).
- **Only publishable keys:** the Supabase URL and publishable key, the Turnstile *site* key and the Sentry DSN.
  Never a Supabase secret/service-role key, Stripe key, Turnstile secret key or Anthropic key. `src/no-secrets.test.ts`
  fails the build if one appears.
- **All rules live on the server** (row level security and database functions), shared with the app. The website only
  calls the same functions the app calls; never put game, price or privacy logic only in TypeScript.
- **Real money only through Stripe, only behind `real_money_live`** (web checkout built 10 Dec, WEB_CHECKOUT_PLAN.md):
  buying a pint is open only when `pc_rates().real_money_live` is on, and always on the TEST project (`buyingOpen` in
  `src/lib/payments.ts`). The server prices every order (`quote_pint`) and makes the pint; the web never sets a price
  or makes a pint itself. Card details go straight into Stripe's own form (js.stripe.com, loaded only on the Buy
  screen) and never touch this site or our database. No Stripe key is ever in the code: the publishable key comes from
  `create-payment` at checkout, as in the app. The web still never redeems pints, and owners' Stripe payouts stay in
  the app (PARITY GAP 6).
- **Wallet codes are tickets** (changed by Michael 1 Dec so friends on the web can redeem): the list never downloads
  a code; a pint's QR code shows only on its own page, for a pint you hold that's ready to use. The web never
  redeems, swaps, refunds or sells pints on: the pub scans the QR in its app.
- Account ids never reach the page: use the functions that return names and `is_me` instead.
- Turnstile tokens go with every sign-in and sign-up. Supabase's captcha switch stays OFF until the iPhone app sends
  tokens too (it's one switch for both; agreed 1 Dec).
- Keep the Content Security Policy in `vite.config.ts` up to date when adding a new outside service.
- The test project is shared with the app's UI tests: the browser tests take `~/Projects/pint-scraper/.test-project.lock`
  and never re-seed the pretend pubs (tests undo their own changes).
- Credit OpenStreetMap wherever pub data or maps show (and the Met Office next to "Sun's out"). Never encourage drinking more.
- Every screen works in light and dark mode, at phone width (16px side margins, no sideways scrolling).
