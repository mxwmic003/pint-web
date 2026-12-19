# pint-web queue

What the web chat picks up next when a list is finished early (Day mode, CLAUDE.md). Top first. Each item matches the
app exactly; the app chat sends the details as it finishes each one. Day mode (6 Dec): no stops; one combined list at the end.

## Built 6 Dec (stacked branches, each matching the app's)

- `navigation` (published 6 Dec): 5 tabs, Home, Explore List/Map, Me + Settings, PC money, ▲▼ arrows.
- `welcome` → `ratings-redesign` → `rewards-2` (off on live until 27a) → `passport` (off on live until 28a) →
  `best-rated-areas`. Published together once the full browser suite passes on the top branch.

## Next (item 4 of the 5 Dec list: the web part of each app item, as the app chat finishes it)

6. ✓ (nothing for the web until Cape Town is live) Cape Town city switching (once Cape Town is live in cities()); the app chat's 29a hides non-live cities' pubs from players.
7. ✓ on main (Match-day mode).
8. ✓ on main (branch crawls): pub crawls and group crawls.
9. ✓ on main (branch rounds): rounds, IOUs, save my seat.
10. ✓ on main (branch reports).
11. ✓ built 7 Dec (branch for-you): "For you" and Ask.
12. ✓ built 7 Dec (branch auctions): practice auctions.

## Added 6 Dec (after the current items)

A. Automated data QC framework (checklist row 140), pint-scraper: entry checks; nightly sweeps (stale prices, jumps and
   outliers against the area median, disagreements, duplicate pubs, closed pubs from OSM changes / no activity /
   reports, opening-hours sanity, feature conflicts, drink-name drift, rating fraud); weekly jobs (AI re-reads a menu
   sample and compares, picks the 20-pub spot-check, scorecard trend); Sentry alerts when thresholds break. pg_cron +
   GitHub Actions; anything undecided goes to the QC hub queue (25a). SQL on Michael's list.
B. Plan only: RECOMMENDATIONS_PLAN.md (checklist rows 141-142), from the credibility system in
   github.com/mxwmic003/lost_traveller: one credibility score per user (price trust + rating reputation + Price Scout),
   the taste profile, every use case (For you pubs, group crawls from invited friends' profiles with consent, new drinks,
   events, relevant deals only, pubs like this one, cold start), the AI assistant set-up (the recommender ranks; the
   assistant calls it as tools and never invents pubs or prices; on-device / Haiku / bigger model by job), and the
   background assistant (opt-in alerts ranked by the recommender, AI only writes the words, ~3 a day max, quiet hours,
   "Why am I seeing this?", never urgency to drink; in-app inbox + local notifications now, real push after the Apple
   Developer membership, web push for the home-screen web app). Sessions per part.

## Web phase 2 (after Michael's decisions)

- ✓ on main (branch pub-portal). Pub owner web portal (the app chat's PUB_PORTAL_PLAN.md, pint-scraper branch `portal-plan`, ROADMAP 15h): roles
  owner / manager / staff via pub_role(), Today, Prices, Deals and offers, Games, Features and hours, Weekly report
  (33a's my_pub_week_report), Staff (one-time invite codes), Payouts link to Stripe, two-step sign-in for owners and
  managers, audit log. Waits for Michael's decisions listed in that plan.

## Waiting (19 Dec)

- Progression (ROADMAP "Progression", 46a): the web part on its own branch, stacked on `new-nav` (the Coming next
  card goes in the For you panel), once the app chat posts 46a's functions and agrees the lines in CHAT_INBOX.
- New navigation (`new-nav`, pushed, not merged): flips on together with the app's when both pass.

## Later

- ✓ on main: friend QR scanning (camera), FriendQrScanner.tsx.
