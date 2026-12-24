# Handover: Chat 1 (the web, pint-web)

Read this first when you take over Chat 1. Chat 2 (the iPhone app and the server) keeps its own handover in the
PinTrader repo: **never write that file**. Anything for Chat 2 goes in `CHAT_INBOX.md` in `~/Projects/pint-scraper-main`
(newest at the top, `date time · from → to · subject`, then `status: open/done`; never secrets; commit to main and push).
This repo is public: nothing private goes in this file. Last updated: 24 Dec 2026, 22:00.

## Start of every session

1. Read `CLAUDE.md` (this repo and pint-scraper), pint-scraper's `ROADMAP.md` and `PARITY.md`, this repo's `QUEUE.md`,
   and `CHAT_INBOX.md`. Mark Chat 2's entries done (with a short note) once handled; never edit its text.
2. `git status` and `git log -5` in every worktree below; check nothing of yours is still running
   (`ps -axo pid,command | grep -E "vite|playwright|caffeinate"`; other projects' servers are not yours: leave them).
3. The shared-Mac rule (`~/.claude/CLAUDE.md`): before any Playwright run, check `uptime` and
   `xcrun simctl list devices booted`; wait while the 1-minute load is over 15. At most 2 workers, only the browsers the
   test needs. Stop your dev servers and test runs when you finish. Never open a VS Code window for a worktree.

## Where things are

| Folder | Branch | What |
|---|---|---|
| `~/Projects/pint-web` | main | Published by GitHub Actions on every push to main. Main = what's live |
| `~/Projects/pint-web-new-nav` | new-nav | New navigation (PARITY GAP 16): 3 tabs, the 🍺 (private I'm here), pour to rate 1–10 with auto-save and Undo, For you panel over the map, "‹ Me" on the Wallet. Behind `NEW_NAV` (test builds + `localStorage newNav=1`; `NEW_NAV_LIVE` false). **Pushed, not merged, not published.** Flips on together with the app's |
| `~/Projects/pint-web-progression` | progression | Progression, the web part (46a), stacked on new-nav. Behind `LIVE_SQL.unlocks` (browser tests only until 46a is live). **Pushed, not merged, not published** |
| `~/Projects/pint-web-crown` | crown | The pub crown, its opt-out (Me › Settings) and guests' Popular near you (46b), stacked on progression. Behind `LIVE_SQL.crown` (browser tests only until Michael runs 46b on live). **Pushed, not merged** |
| `~/Projects/pint-web-idbuy` | id-buy-here | "I'd buy here" on pubs not on Pint Trader (PARITY gap 4): ask to join + bids. From main. WIP, `e2e/demand.spec.ts` not run yet |
| `~/Projects/pint-web-photos` | menu-photos | Menu and receipt photos on every pub (PARITY gap 5), the app's wording. From main. WIP, new test in `e2e/rewards2.spec.ts` not run yet |
| `~/Projects/pint-web-nav-proto` | nav-proto | The clickable prototype, kept as a reference. **Never published, never pushed** (on purpose) |
| `~/Projects/pint-web-queue-tidy` | queue-tidy | QUEUE.md brought up to date (19 Dec). Pushed, not merged; merge any time (text only) |
| `~/Projects/pint-scraper-inbox` | detached at origin/main | Chat 1's own checkout for writing CHAT_INBOX.md (`git fetch`, `git checkout --detach origin/main`, edit, commit, `git push origin HEAD:main`) |
| `~/Projects/pint-scraper` | main-shared | Holds `.env` (test logins, never printed) and `.test-project.lock`. Chat 2's: don't switch its branch |
| `~/Projects/pint-scraper-main` and other pint-scraper / PinTrader folders | | Chat 2's. Read only |
| `~/Projects/pint-web-safety-logs` | | Every `npm run safety:live` log. Keep a failed run's log even if the rerun passes, and name the failed check |

Old merged branches are kept as branches (their worktrees were removed 17 Dec).

## In progress / waiting

**Goal (Michael, 20 Dec): a finished website to show people this afternoon.** His list:
1. ✓ 46a checked on live (read only: `unlock_rules` identical to TEST; `my_unlocks`/`my_taste` refuse guests) and
   `LIVE_SQL.unlocks` set to true on `progression` (`25c3286`).
2. ✓ Crown, opt-out, Popular near you and crowns on map pins on `crown` (`a2348f6`), all browser tests pass (logs/
   crown-preshow-e2e-21dec.log; logs are git-ignored, they stay in the folder). Goes live once Michael has run 46b
   on live (then set `LIVE_SQL.crown` true after a read-only check, as with 46a).
3. ✓ Pre-show: sign-up end to end passes (TEST refuses example.com at sign-up, so the test makes the account by the
   admin route; the form now says "That email address doesn't look right"), first visit on a phone passes, nothing
   test-only on screen; screenshots in `design/k-screenshots/preshow-20dec/` on `crown`.
4. When Chat 2 posts "merged" in the inbox: merge new-nav → progression → crown into main, set `NEW_NAV_LIVE` true,
   full suite (log in `logs/`), publish, then `npm run safety:live` about 10 minutes later.

- New navigation: flips on live in step 4, together with the app's.
- GAPS.md (audit of everything not built) merged to pint-scraper main (99adf1e), 20 Dec.
- Every browser test run goes through `~/bin/mac-test-queue run "Pint Trader web" -- …` (Mac queue first, then the TEST
  lock). Also finished, tests pass, not merged: `id-buy-here` (PARITY gap 4, `714facf`) and `menu-photos` (gap 5,
  `797c312`), both from main. Chat 2 told (inbox 21 Dec 00:30).
- GAPS.md (audit of everything not built) merged to pint-scraper main (99adf1e), 20 Dec.
- Every browser test run goes through `~/bin/mac-test-queue run "Pint Trader web" -- …` (Mac queue first, then the TEST
  lock). Queued now: crown rerun, then `id-buy-here` (logs/demand-e2e-20dec.log), then `menu-photos`
  (logs/photos-e2e-20dec.log). Crown on the map pin: built (above). After
  today's list, at High: AI core (Chat 2's AI_CORE_PLAN.md; parts 1–2 no longer on hold), web side as names arrive.
  Clean-up after the merges: delete pint-web branches fully merged into main (local + GitHub); list unmerged ones and
  ask Michael before deleting; keep nav-proto.
- On hold (Michael): recommendations parts 1–2; photos and Pint with me? (waiting for the lawyer).
- Nothing published since 15 Dec (main `92367fa`), apart from HANDOVER-only pushes.

## Next 3 steps

**State at 22:00, 24 Dec.** AI core MERGED and published (main 9d8af66, 21:10; full suite 243/244, the 1 a leaderboard
timing flake, 5/5 on rerun). Live check 21:17 failed 7/50 because the LIVE Supabase project stopped answering at ~21:25
(even auth health times out; TEST fine). Log kept: ../pint-web-safety-logs/2026-12-24_2117-ai-core.log. Chat 2 told
(inbox 0c4cb3d). Not a web fault. Rerun safety:live once live answers.
Design batch 1: every item's own specs pass on TEST (fixed on the way: pill glide endless loop + jump, drawn List/Map
on the switch, odometer plain text at rest, toast tests). All merged into `design-batch1` (../pint-web-batch1, efd1084);
full suite running (logs/batch1-full-24dec.log). Publish only when the suite passes AND live answers again.
Test session "Pint Trader web" is mine since 20:54: `session end` when the report is ready.

1. When the session starts: aicore.spec → full suite on ai-core → merge to main (publishes) → `npm run safety:live`
   ~10 min later (log in ../pint-web-safety-logs). Then each design branch's own spec(s) + "before" screenshots from
   main into design/screenshots/<n>-*/before-*.png; then merge design-motion first and the rest on top, full suite,
   publish, live check. `session end` when the report for Michael is ready.
2. Cookies (answer for Michael): the site sets no analytics and no cookies of its own (sign-in and settings are in
   localStorage). Sentry = error reports only, no cookies, no sessions, no replays. Third parties only when used:
   Cloudflare Turnstile (sign-up) and Stripe.js (Buy screens; Stripe sets its own fraud-prevention cookies). To confirm
   on live with a read-only browser look at the cookies (queue).
3. Final ONE list for Michael incl. deviations: K signature timings kept (flap/pour/bubbles/ticker/400 ms lights-dim);
   📍 ⭐ and passport stamps stay emoji; "browser" for "phone" and "Picks in For you" wording; my_credibility not shown;
   the profiling privacy wording is a Michael stop point before the opt-in is used on live; hash URLs mean search
   engines only see the start page (LocalBusiness per pub has little effect until pages get real URLs).

## Rules that bite

- Live is never used for tests; `npm run safety:live` is read-only, about 10 minutes after a deploy.
- The test project is shared with the app's UI tests: `npm run e2e` takes the lock; never re-seed; pretend pubs only.
- A feature whose SQL isn't live yet sits behind `LIVE_SQL` in `src/config.ts`.
- Every app/web difference is flagged as a "PARITY GAP" (PARITY.md in pint-scraper). Wording matches the app exactly.
- Screenshots in light and dark. Never encourage drinking more; never reward ratings.
- Day mode: one branch per item in its own worktree with its own `npm ci` (never symlink node_modules). Run only the
  tests for what changed, and the whole suite once before publishing.
- Never switch branches or stash in a folder while a test run is going on there.
- Michael wants plain English and ONE list at the end of each step: commits per repo, "For the docs", exact taps.
