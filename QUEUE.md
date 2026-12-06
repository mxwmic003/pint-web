# pint-web queue

What the web chat picks up next when a list is finished early (Day mode, CLAUDE.md). Top first. Each item matches the
app exactly; the app chat sends the details as it finishes each one. Stop for Michael's test every 3 items.

## Waiting for Michael's test (built, not yet published)

- Branch `qc-hub`: data QC hub (needs 25a on live), Pint Stats with share cards, Forgot password (needs the redirect URL
  in Supabase Auth). Publish after the full browser suite passes.

## Next (item 4 of the 5 Dec list: the web part of each app item)

1. Navigation: 5 tabs (Home, Explore = list + map with a List/Map pill, Market, Wallet, Me + Settings gear); Pint
   Credits shown as "PC 6.40" (practice colour #5B4BB7 / #A597FF, the PRACTICE tag); arrows "▲ 1.2%" / "▼ 0.8%".
2. Welcome, onboarding (4 skippable taps saved on the device only), guests, the city chip "London ▾".
3. Ratings redesign (26a): I'm here → the drinks → tap a score saves it; Unverified; "Rate where you've been"
   (my_recent_visits); rating first on the pub page; My ratings " · unverified".
4. Rewards parts 2–3 (27a, pint-scraper branch rewards-2, stacked on ratings-redesign; on the test project only):
   - Menu / receipt photo → points: call read-menu (signed in) with {image: base64 JPEG, pub_id, kind: "menu"|"receipt"};
     it reads, checks and saves the prices itself and returns {drinks, saved: {saved, points, status, reason}} or
     {drinks: [], refused}. On the web: a file input with the phone camera (capture), downscaled JPEG. Never insert photo
     prices directly (price_reports refuses method photo/receipt from players).
   - Bounty: pubs with no price checked in 30 days: a target pin, "No price yet · Bounty ×2", and the pub-page banner
     "Bounty: no price checked here for 30 days. Report a price or photograph the menu for double Price Scout points."
   - Price Scout: scout_leaderboard(p_area, p_days) and scout_of_the_week() (top 3 + me), with a share card
     "PRICE SCOUT · N prices · Confirmed this week at N London pubs…".
   - History: a photo is one row, kind 'menu_photo'.
   - Part 4 waits for the lawyer.
5. Pint passport.
6. Cape Town city switching (once Cape Town is live in cities()).
7. Match-day mode.
8. Pub crawls (and group crawls).
9. Rounds, IOUs, save my seat.
10. Reports.
11. "For you" (personalised Home).
12. Auctions (practice market first).

## Later

- Friend QR scanning (camera) on the web.
- Best rated: the full area list (like the app's), not just "near me" and typed areas.
