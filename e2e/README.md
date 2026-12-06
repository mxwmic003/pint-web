# Browser tests (Playwright)

`npm run e2e` runs the site on this computer **pointed at the test project** ("PintTrader Test"), never the live one,
and tests it in iPhone Safari (WebKit), plus Android and desktop sizes for the screens test.

- **Settings:** read from pint-scraper's `.env` on this computer (`TEST_SUPABASE_URL`, `TEST_SUPABASE_PUBLISHABLE_KEY`,
  `TEST_SUPABASE_DB_PASSWORD`, `TEST_USER_A/B_EMAIL` and `_PASSWORD`). Never printed, never saved in this repo.
  Another place: `PINT_SCRAPER_ENV=/path/to/.env npm run e2e`. The test mode refuses the live project, and the
  published build refuses the test mode.
- **Before each run:** pint-scraper's `supabase/test-project/setup.sh reset` clears what the test accounts did (the
  same reset the app's UI tests use, so don't run both at once), then `seed-web.sql` adds two Wallet pints for A, a
  news story and the market bots' prices.
- **What's covered:** sign-in (and a wrong password), trading at the best price and at my price (waiting, then
  cancelled), portfolio with the allocation ring, live trades, Wallet (the list never downloads a code; Show QR
  for a pint you hold, decoded and matched; B can't open A's; turns to Redeemed when scanned), Delete my account (as
  the DELETE account, made again before every run), Price Scout, Friends between A and B (set up, find, accept, check in, cheers, map layer, pause, friend code, block;
  no account ids in any answer), I'm here and ratings with an emulated location (and that it's never sent), Best
  rated, the Portfolio drill-down, Market search, the security re-check (security.spec.ts), the QC hub as OWNER (the test admin), Pint Stats and share cards, Forgot password (a reset link made with the test secret key), news cheers and comments between A and B (a link refused, delete my comment), leaderboard name and
  report, and every page at three screen sizes with no errors and no sideways scrolling.
- **Needs:** `npx playwright install webkit` once, Google Chrome, and the Postgres tools (`brew install libpq`).
- **macOS keeps the display awake while they run** (`caffeinate`): Safari's engine can't click anything while the
  display is asleep, so every test would time out.
- Failure screenshots land in `e2e/results/` (not saved in git).
