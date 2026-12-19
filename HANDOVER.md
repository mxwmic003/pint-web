# Handover: Chat 1 (the web, pint-web)

Read this first when you take over Chat 1. Chat 2 (the iPhone app and the server) keeps its own handover in the
PinTrader repo: **never write that file**. Anything for Chat 2 goes in `CHAT_INBOX.md` in `~/Projects/pint-scraper-main`
(newest at the top, `date time · from → to · subject`, then `status: open/done`; never secrets; commit to main and push).
This repo is public: nothing private goes in this file. Last updated: 19 Dec 2026.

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
| `~/Projects/pint-web-nav-proto` | nav-proto | The clickable prototype, kept as a reference. **Never published, never pushed** (on purpose) |
| `~/Projects/pint-web-queue-tidy` | queue-tidy | QUEUE.md brought up to date (19 Dec). Pushed, not merged; merge any time (text only) |
| `~/Projects/pint-scraper-inbox` | detached at origin/main | Chat 1's own checkout for writing CHAT_INBOX.md (`git fetch`, `git checkout --detach origin/main`, edit, commit, `git push origin HEAD:main`) |
| `~/Projects/pint-scraper` | main-shared | Holds `.env` (test logins, never printed) and `.test-project.lock`. Chat 2's: don't switch its branch |
| `~/Projects/pint-scraper-main` and other pint-scraper / PinTrader folders | | Chat 2's. Read only |
| `~/Projects/pint-web-safety-logs` | | Every `npm run safety:live` log. Keep a failed run's log even if the rerun passes, and name the failed check |

Old merged branches are kept as branches (their worktrees were removed 17 Dec).

## In progress / waiting

- **Progression (ROADMAP "Progression", 46a):** built on `progression` (19 Dec): Coming next card (Home and the For you
  panel), picks hidden until ready, Your locals counted in the browser, Your taste on Me, Friends extras, Me › Settings ›
  Features. Lines come from `unlock_rules`, never copied. Tests: `e2e/progression.spec.ts` (8), `src/lib/unlocks.test.ts`;
  For you tests switch the picks on early. Screenshots retaken and checked (`284a167`, all 8 tests pass). To do: flip
  `LIVE_SQL.unlocks` to true once Michael has run 46a on live; merge after new-nav.
- **New navigation:** waiting for Michael to test, then flips on with the app's (both sides together).
- On hold (Michael): recommendations parts 1–2; photos and Pint with me? (waiting for the lawyer).
- Nothing published since 15 Dec (main `92367fa`).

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
