# Handover: Chat 1 (the web, pint-web)

Read this first when you take over Chat 1. Chat 2 (the iPhone app and the server) keeps its own handover in the
PinTrader repo: **never write that file**. Anything for Chat 2 goes in `CHAT_INBOX.md` in `~/Projects/pint-scraper-main`
(newest at the top, `date time · from → to · subject`, then `status: open/done`; never secrets; commit to main and push).
This repo is public: nothing private goes in this file. Last updated: 28 Dec 2026.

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

**28 Dec (NOW, top priority, Michael):** live is up on the Mac at `https://michaels-macbook-pro.tailda2909.ts.net`
(inbox 13:40; publishable key there). The published site still calls the dead cloud project, so it's broken for
everyone. `local-supabase` a31d0d6 has the new address + key (unit 376/376; read-only probe: auth/REST 200, /project/
default, /pg/, /mcp, /auth/v1/admin 404). .env now points at local TEST (127.0.0.1:56321, DB 56322). Steps: one Mac
session (`session start "Pint Trader web"`) → full suite on local-supabase (log logs/full-local-28dec.log) → fix/rerun
to green → merge local-supabase (contains design-batch1) into main → publish → ~10 min → `npm run safety:live` + by
hand: sign-in, a price list, sign-up says "check your email", admin pages 404 → session end → inbox reply → ONE list.
**2 Jan 15:50, IN PROGRESS: signature opening to Michael's approved demo (brief pasted 2 Jan, reference artifact
1SbVzp5tsVVfhMHeFvwLez).** Branch `opening` (../pint-web-opening, 9d0fdcc, pushed, NOT to be merged until Michael OKs the
recording): engine src/lib/opening.ts (sprout, orbit, spring 95/11 → 170/16, pendulum ±38°, populate 45 ms; unit
tests src/lib/opening.test.ts 22/22, all unit 413/413), src/components/SignatureOpening.tsx (one rAF loop; ?record=1 for
recordings), art src/assets/opening/*.svg, WelcomePage shows it first ("Let's begin" scrolls to the old choices),
e2e/opening.spec.ts (3 sizes, ring on screen, skip, short, Reduce Motion, light/dark shots to design/screenshots/
opening-2jan), design/concepts/opening/record-app.mjs (opening-small-phone / large-phone / desktop .mp4). Queued in the
Mac session (scratchpad opening.sh): opening spec → recordings → 15 welcome specs → Lighthouse (logs/opening-*-2jan.log,
logs/record-2jan.log, logs/lighthouse-opening-2jan.log). Timings posted to Chat 2 (inbox 66e692b). Next: fix any
failures, commit the videos + shots, send Michael the recordings, release only on his OK.
**2 Jan 15:40, IN PROGRESS: walkthrough + lines on live.** Branch `walkthrough` (../pint-web-tour, 82cb025, pushed,
not merged): the §5.3 walkthrough with Chat 2's words (agreed in the inbox 3923085): src/lib/tour.ts (words, state in
localStorage), src/components/Tour.tsx (offer, spotlight steps, What next?, CompleteSetup, HelpCard; loaded lazily from
Layout), ? on Me → #/account/help, Help card in Settings, data-tour on the 4 nav controls; e2e/tour.spec.ts (light/dark
shots to design/screenshots/walkthrough-2jan). Same branch: `LIVE_SQL.lines = true` (line data on live since 14:10;
hidden where a city has no lines). Unit 395/395. Next: session (specs → Lighthouse → full suite, logs/tour-*-2jan.log)
→ merge → publish → live check. The 11:25 publish's live check was still waiting for the Mac at 14:10 (load 15–97).
**2 Jan 11:40: DONE and published.** (1) main 18cd959 (10:37): taste opt-in ON on live with Michael's FINAL wording
(src/lib/learnText.ts, word for word; TASTE_OPT_IN = true; app opened at the same time), guest assistant ON
(GUEST_ASSISTANT_LIVE = true), privacy page matches (updated 2 Jan), welcome layout steady (Lighthouse mobile
performance 94, layout shift 0; target 95 for the opening). Live check 50/50: safety log 2027-01-02_1107-optin-guest.
(2) main 87d0858 (11:25): fire-lines = fireplace/log fire (50a: open_fire chip, log fire counts as fireplace, "the pub's
website" wording) + pubs along a line (51a: Filters › Near a station, Plan a crawl › Along a line), both behind
LIVE_SQL.lines = TEST only until Chat 2 posts 50a/51a are live (then set `lines: true`, test, publish); full suite 285/285.
Also merged: the opening concept (design/concepts/opening/, videos opening-day.mp4 / opening-night.mp4) for Michael's OK.
A real guest question on live needs a person (Turnstile asks automated browsers to tick): Michael to try one.
Next: live check for 87d0858 (running), Michael's answer on the opening, 50a/51a live → lines on, drop sim_market fallback.
**1 Jan 15:45: wow DONE and published** (main 9f84e18, 31 Dec 21:34). Full suite 277/282 then the 5 failures fixed
(tests waiting for pages that now load on demand; pub test's sample-price label ages to "Needs a check"; only test files
changed), each rerun green; unit 384/384. Live check 50/50: ~/Projects/pint-web-safety-logs/2027-01-01_0530-wow-rerun.log
(kept: 2026-12-31_2216-wow.log, where the run never started: `dig @1.1.1.1` for the live host timed out at 01:37 after
waiting in the queue 22:16–01:37). Lighthouse mobile on #/welcome: performance 87 (target 90+; layout shift 0.129 in
.welcome-body, LCP 3.0 s), accessibility/best practices/SEO 100. Phone shots (live, light/dark): design/screenshots/
wow-30dec/. Waiting on Chat 2 (inbox a4dbb31): the opt-in text word for word (then TASTE_OPT_IN true + update
src/taste-optin.test.ts + publish), guest assistant live (then GUEST_ASSISTANT_LIVE true), fireplace/transport specs.
Opening concept: each thing now lands on the part of a row it owns (no QR voucher), per Michael's 31 Dec rule; videos
being recorded (design/concepts/opening/). Design Standard unchanged (v1.2.1). Next: Lighthouse 90+ (the layout shift),
the opening's ONE question to Michael, then the Chat 2 items as they arrive.
**31 Dec 14:20, IN PROGRESS: "wow" (the 20:00 publish on 30 Dec was MISSED: the Mac slept at 16:20 and its lid was
closed at 18:41, so this session stopped until 13:56 today; nothing from wow is published).** Branch `wow` (../pint-web-wow,
pushed). 30 Dec 18:33 specs: 44 passed, 3 failed, all fixed in 9c7518a (map clears "find me" with replaceState, not a
late navigation that pulled visitors back to the map; Try-market test refuses only sim_trade/sim_join writes; the guest
assistant is checked against Chat 2's written contract because TEST has no assistant-guest function right now (404):
the real call still to check once Chat 2's guest-demo is running). Unit 384/384. og-image.png rendered and committed.
Scripts that need the server's host take API_HOST=… when run (no script may name live). Opt-in: STILL OFF on live and
must stay off: Chat 2 (inbox 31 Dec 14:05) says the server does NOT learn from "the pubs you look at", so Michael's
approved words need changing (or a server change) first. Next: one session → specs → Lighthouse → full suite (logs/
wow-*-31dec.log) → merge → publish → ~10 min → safety:live → phone shots → concept videos → ONE list.
**30 Dec 16:25, IN PROGRESS: "wow" release for Michael to share tonight (publish by ~20:00; the Mac queue has quiet
hours 19:30–23:00, so the final suite + publish + live check must START by ~18:30).** Branch `wow` (../pint-web-wow,
3662d22), pushed, not merged. Built: privacy page #/privacy (footer, sign-up, Settings, opt-in links; draft status in
design/PRIVACY_REVIEW.md, not on the page); opt-in wording as Michael approved (opt-in still OFF on live until the
privacy page is live AND Chat 2 confirms 30-day deletion); "short break" page when the server can't be reached;
welcome: hook over a drawn map, "Explore pubs near me" (map finds you), Popular near you; Try the market for guests
(browser-only PC, practice_prices with sim_market fallback); guest assistant (assistant-guest; GUEST_ASSISTANT_LIVE
false until Chat 2 posts it's live); share preview tags (og-image.png still to render: scripts/share-image.mjs);
pages load on demand (start script 328 → 204 KB gz); scripts/lighthouse.sh; scripts/phone-shots.mjs (5 live shots,
light/dark, after publish). Signature opening CONCEPT (not in the app) in design/concepts/opening/ (record.mjs makes
the videos). Not yet run: any browser test of this branch (waiting for the Mac). Next: share image → specs (privacy,
break, wow, aicore, screens, preshow) → Lighthouse → full suite → merge → publish → live check → shots → concept videos.
**30 Dec 15:25:** live check 50/50 after Chat 2's server fix (logs 2026-12-30_1459 and _1519). Published a3447e4: the
taste opt-in is OFF on live (`TASTE_OPT_IN` = test builds only, src/config.ts) until Michael approves its wording (inbox
b7647df). On his "approved" (or changed wording): apply any changes, set TASTE_OPT_IN to true, update
src/taste-optin.test.ts, full suite, publish, live check. Michael agreed all design deviations (30 Dec).
**29 Dec 18:05: DONE.** local-supabase (live on the Mac + design batch 1) merged and published (main 53a8bd1, 17:48;
6943230 = live-check fixes). Suite on local TEST 276/276, unit 376/376. safety:live 46/50: the 4 left wait on one server
item for Michael (private inbox ffca66e); rerun `npm run safety:live` when Chat 2 posts it's done. First run's log kept
(2026-12-29_1757-local-live.log: Chrome on this Mac sees the live name as a tailnet address and blocks it; the live
config now resolves it as a visitor does). Hand checks (read-only) pass: handcheck/ in ../pint-web-local (untracked).
Toasts now sit at the top while a sheet is open. Session ended 18:03. Next: the 4 safety checks after the server fix;
then the older list below (new-nav, crown, id-buy-here, menu-photos).
**29 Dec earlier:** full suite on local TEST 262/276 (logs/full-local-28dec.log in ../pint-web-local). Test-only fixes
pushed (sign-up refusal stood in; Cape Town prices dated today). What's left are server settings after the move; the
details are in the private inbox (29 Dec entries, a51fd94 + 5b4722e), not here (public repo). Second full run:
logs/full2-local-29dec.log.
**27 Dec:** a new Chat 2 session runs the move; it posts in the inbox when local live is up. Per Chat 2 (25 Dec): cloud
live answers 503 since ~04:00 25 Dec (the live site has no data until the move); local TEST is ready on
127.0.0.1:56321 (DB 56322) but .env still points at cloud TEST until `move-to-docker` merges; live address waits on
Michael (Docker bind fix, tunnel account). local-supabase now c4668ba (+ the nav glass fills once, as the app).
**State 25 Dec.** Michael: live and TEST move to local Supabase in Docker on this Mac (Chat 2 leads). HOLD design-batch1
until Chat 2 posts the new live address. Then: `local-supabase` (../pint-web-local, 672b74f, from design-batch1) gets the
new address + key in src/liveProject.ts → full suite against the local TEST (needs the new TEST_DB_* in .env) → merge
into main (publishes) → `npm run safety:live` against the new address (log in ../pint-web-safety-logs).
`local-supabase` already reads every address from one place (e2e/env.ts testDbConninfo, liveProject.ts for the safety
check). What I asked Chat 2 for, and the 4 safety points (new JWT secret/keys, only Kong exposed, SMTP/redirects/
webhooks/cron/storage/backups, the Mac must stay awake): inbox 544e2ac.
Earlier: AI core published 24 Dec (9d8af66); the old live project stopped answering ~21:25 (log kept,
2026-12-24_2117-ai-core.log). design-batch1 ce0131a passed the full suite (275/276 + the one fixed).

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

- **Mac test queue: hold the session until the batch is green (Michael, 27 Dec).** One `mac-test-queue session start
  "Pint Trader web"` per batch, kept through the full run, every fix and rerun until green, the screenshots and checks,
  and the merge and push. `session end` only when green and merged (or the report is ready); never between a failure
  and its rerun or with a fix unchecked. It lapses after 30 min with no run: if a fix takes longer, run the failing test
  alone meanwhile. Then let go at once and stop your own dev servers and test runners. Unchanged: never edit the lock or
  tickets, never test around the queue, Playwright at most 2 workers, light work needs no queue.

- Live is never used for tests; `npm run safety:live` is read-only, about 10 minutes after a deploy.
- The test project is shared with the app's UI tests: `npm run e2e` takes the lock; never re-seed; pretend pubs only.
- A feature whose SQL isn't live yet sits behind `LIVE_SQL` in `src/config.ts`.
- Every app/web difference is flagged as a "PARITY GAP" (PARITY.md in pint-scraper). Wording matches the app exactly.
- Screenshots in light and dark. Never encourage drinking more; never reward ratings.
- Day mode: one branch per item in its own worktree with its own `npm ci` (never symlink node_modules). Run only the
  tests for what changed, and the whole suite once before publishing.
- Never switch branches or stash in a folder while a test run is going on there.
- Michael wants plain English and ONE list at the end of each step: commits per repo, "For the docs", exact taps.
