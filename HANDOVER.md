# Handover: Chat 1 (the web, pint-web)

Read this first when you take over Chat 1. Chat 2 (the iPhone app and the server) keeps its own handover in the
PinTrader repo: **never write that file**. Anything for Chat 2 goes in `CHAT_INBOX.md` in `~/Projects/pint-scraper-main`
(newest at the top, `date time · from → to · subject`, then `status: open/done`; never secrets; commit to main and push).
This repo is public: nothing private goes in this file. Last updated: 20 Dec 2026.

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

(24 Dec) Done: design-k and queue-tidy deleted (main already had K_DESIGN.md and the reference screens). Design
Standard: CLAUDE.md "Design" section, K_DESIGN.md header + "Deliberate exceptions", `design/STANDARD_AUDIT.md`
(merged, main `78f235a`); posted to Chat 2 for comparison (inbox 24 Dec). Chat 2 posted the AI-core names (inbox
23 Dec; TEST only until they say 47a–47f are live).
In progress 24 Dec (Michael switched me to High):
- AI core web: branch `ai-core` (../pint-web-ai), LIVE_SQL.aiCore true (live since Chat 2's 13:40 entry, checked
  read-only). e2e/aicore.spec.ts written, not run yet (waiting for a queue session). Then full suite, merge, publish.
- Design batch 1 (Standard v1): item 3 motion tokens `design-motion` (c73bc1f); item 1 skeletons `design-skeletons`
  (b9bcc15, from design-motion). Next: 2 icons, 4 pill glide, 5 button→progress→tick, 6 toasts, 7 card→pub page,
  8 odometer; llms.txt + schema.org; cookie answer. Screenshots go in design/screenshots/<n>-<item>/.

Done 24 Dec: tests on the new navigation, merged and published (main 96345a3, Publish green 09:28). Full suite 233
passed + the last 4 fixed (25/25); logs in ../pint-web-tests/logs/tests-new-nav-{1,2,3}.log (git-ignored). Two live bugs
fixed in it: share/filter sheets under the new nav, and the new tab bar not hiding while typing. Deleted tests of screens
that are gone (Home's name flip x4, old tab bar x2, newnav "switch off"). Live check due ~09:38.
Design audit compared with Chat 2 (inbox d36b8ee): same list; agreed shared motion/token names before building.

1. Fix the failures, priority: sign-up, rate a pint, report a price, Wallet, Market; delete tests of screens that no
   longer exist (old Home, Explore start, old tab bar); full suite; merge (Michael: at Medium).
2. Compare design audits with Chat 2 when theirs arrives; agree item names so fixes ship on both.
3. AI core web side at High (Michael switches): recommend(), drink_scores, taste opt-in + Me › What we think you like,
   my_experience card order, alerts list, assistant (not deployed yet), my_credibility line, parse-search 503 fallback.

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
