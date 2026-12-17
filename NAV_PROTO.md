# New navigation: prototype (15 Dec) and phase 1 (16 Dec)

## Decisions (Michael, 16 Dec)

- **Phase 1, building now, PARITY GAP 16**: app and web ship together, behind a **new_nav** switch that stays off on
  live until both sides pass. The 3 tabs (Explore on the map · centre 🍺 · Market), Me from your picture, the Wallet in
  Me with "Your pints" on Market, the For you cards over the map. The 🍺 is the **private "I'm here"** (checked on the
  phone, the location never sent); **"Tell friends I'm here"** (friends' check-in) is a separate, optional step after it.
  **Pour to rate** with the VoiceOver / keyboard and − / + alternative; freshness waits for a small server change.
  **Haptics on the app only.**
- **Phase 2**: the pub crown (the top Price Scout over 30 days, never drinks or visits), with a setting so people can
  opt out of being shown.
- **On hold until the lawyer answers**: pub photos and "Pint with me?" (Online Safety Act; invites also need push
  notifications). They stay in this document only; nothing is built for them outside the `nav-proto` branch.
- **Later the same day (Michael, 16 Dec):**
  1. **The switch:** no beta row on live on either side. The app shows its "New navigation (beta)" row only in test
     builds; the web's stays a test-build switch. Both flip on together when both pass.
  2. **Pour score 1–10 on the glass.** The server stays 0–10, so no SQL; the lowest pour counts as 1.
  3. **For you: a panel over the map, as on the app**, not a pull-up sheet (a sheet covers the 🍺 and the tab bar). It
     opens from "For you ⌃" next to List | Map; "Map", "For you ⌄", Escape or pulling its top edge down closes it.
- **Saving a rating (Michael, 17 Dec): auto-save on both sides, no Save button.** Lifting your finger saves at once;
  − / +, the keyboard, VoiceOver and the head save about 1 s after the last change (one call). Then `Saved 7/10` · `Undo`
  for 5 s (`Saved 7/10 (unverified)` with no proof of a visit); screen readers hear `Saved, 7 out of 10`. Undo puts back
  the rating from before (`Undone, back to 7 out of 10`) or removes a new one (`Undone, rating removed`). Under the glass:
  `Slide up the glass (or − and +): 1 = undrinkable, 10 = perfect. It saves as you go, and you can undo.` (Chat 2's exact
  wording, inbox 17 Dec 01:45.) **45a (freshness) is live** (17 Dec); `LIVE_SQL.freshness` is on.
- The `nav-proto` branch stays as the clickable reference (`npm run proto` there). Phase 1 is built on `new-nav`.

**Web phase 1 (branch `new-nav`):** `src/nav/` (flag, NavBar, PintSheet, PourRate, nav.css), the same page edits as the
prototype, tests in `e2e/newnav.spec.ts`, pictures in `design/k-screenshots/new-nav-16dec/`. The switch is
`NEW_NAV_LIVE` in `src/nav/flag.ts` (false); the test build turns it on per test with localStorage `newNav` = `1`.
Freshness is `LIVE_SQL.freshness` (false) in `src/config.ts`.

---

The rest of this file is the prototype's write-up (15 Dec), corrected with Chat 2's notes (16 Dec, CHAT_INBOX.md).


From a friend's test (Michael, 15 Dec). A clickable prototype on the web, branch `nav-proto`, **not published**.
Screens and a recording: `design/k-screenshots/nav-proto-15dec/` (light and dark; `nav-proto-tour.webm`).

**How to open it:** in `pint-web` on branch `nav-proto`:
`NAV_PROTO=1 npm run e2e -- --project=navproto` re-takes the screenshots and the recording. To
click around yourself: `npm run proto` (see "Run it" at the end).

**What's real and what's pretend:** the map, pubs, prices, Me, Market and the Wallet are the real screens, reading the
test project. Everything new is **pretend, kept in the browser tab and never sent anywhere**: check-ins, photos,
ratings, invites, friends ("Sam", "Priya", "Tom", "Ama") and crowns. It is all behind one switch (`VITE_NAV_PROTO=1`)
that the Publish workflow never sets, so none of it can reach the live site. No SQL was written or run.

## 1. The screens

| Screen | What it does |
|---|---|
| **Tab bar** | Three places: **Explore** · a big centre **🍺** · **Market**. Home, Wallet and the Me tab are gone from the bar. |
| **Your picture (top right)** | On every screen; opens **Me**. Shows your initials. |
| **Explore** | Opens on the **map** (Home and Explore both land here). The List / Map switch stays. |
| **For you sheet** | Home's cards (the pub you're near, cheapest pint, tiles, portfolio, picks, rate where you've been, Best rated, Pint Index) in a **pull-up sheet over the map**: a "For you" peek at the bottom; tap or swipe up to open, swipe down for the map. |
| **Me** | As today, plus **👛 Wallet** (moved from the tab bar). |
| **Market** | As today, plus a **🍺 Your pints** shortcut at the top (opens the Wallet). |
| **Centre 🍺** | Tap = **check in at the nearest pub**. It asks for your location straight away; one pub within the "I'm here" distance (the server's setting `im_here_radius_m`, 150 m today, compared **on the phone**) = checked in at once; several = "Which pub are you in?" with distances; none = "No pub within 150 m" and the nearest. Then four big buttons: **📷 Add a photo**, **⭐ Rate it**, **🏷️ Report a price** (opens the pub page, where "Report a price" is), **🍺 Pint with me?**. "Not here? Check in somewhere else" undoes it. |
| **Pour to rate** | Slide a finger up the glass: the beer level is the score, **1–10**, with the number rising beside it and a light tick per step. The **foam** on top is **freshness**: Flat / OK / Fresh (drag the foam, or tap the three buttons). **Plain way, always there:** the glass is a slider for VoiceOver and the keyboard (arrow keys, Home/End), plus **− and +** buttons. **Reduced motion:** the beer jumps to its level, no pouring. |
| **Pint with me?** | Your friends in a row; **flick the glass towards one** (or tap their picture: the plain way). Then: the pub (filled in), a time (Now / In 30 min / 7pm / 8pm), a short note (80 characters). "Send invite" → "Invite sent to Sam" and a preview of **what Sam sees**, with **Yes / Maybe / Can't**. Says every time: *"An invite only: no money, credit or pints change hands."* |
| **Pub page: crown** | **👑 Sam is this pub's top Price Scout** · "N confirmed prices and photos here in the last 30 days. Never for drinks or visits." |
| **Map: crown** | A small 👑 on the pin of a crowned pub (and "crowned: Sam is its top Price Scout" for screen readers). |
| **Pub page: photos** | A Photos section: everyone's photos, and yours once you've checked in there ("Check in here (the 🍺 button) to add a photo" until then). **Report** and **Block** on every photo that isn't yours. Report → a reason (Not this pub / Rude or offensive / Shows people who didn't agree / Spam or an advert) → hidden for you at once, "our team will check it". Block → you don't see that person's photos again. **No friends feed.** |
| **QC hub: photo reports** | Reported photos with **Keep it / Remove photo / Remove and stop their uploads**. |

**Not built in the prototype:** the friend's side of an invite as a real notification (shown as a preview only), undo
for Block (the message points to Me › Privacy), taking a photo with the camera inside the page (it uses the phone's
own picker, which offers the camera).

## 2. What changes for the app (Chat 2)

- **Tab bar:** three items with a raised centre button. The app's bar is already custom (the K floating bar over a
  hidden `TabView`), so this is a small change. The 65 UI tests navigate with `openTab` / `-startTab`: about 1 day to move them. Me moves to a toolbar picture on every root screen.
- **Wallet into Me**, and a "Your pints" row at the top of Market.
- **Explore opens on the map** with Home's cards in an **overlay inside Explore that you drag up and down** (not a
  `.sheet`: a sheet would cover the floating bar and the centre button and block pushes). About 1 day more.
- **Centre button:** location (on the phone) → pubs within `im_here_radius_m` → the private I'm here → Rate a pint,
  Report a price, Tell friends I'm here (separate, optional), the pub's page. No photo or invite buttons in phase 1.
- **Pour to rate:** a `DragGesture` on the glass; `UISelectionFeedbackGenerator` per step (**haptics on the app only**: the web has none); `.accessibilityAdjustableAction`
  for VoiceOver; − / + buttons; `accessibilityReduceMotion` = no animation. Scores 1–10 on the glass (the server stays 0–10). Ratings gain **freshness** (0–2) once the SQL is in.
- **Pint with me?:** a drag gesture with release velocity picking the friend; push notification to the friend with Yes /
  Maybe / Can't as notification actions.
- **Photos:** PhotosPicker / camera after a check-in; Report and Block on each photo; the map pin and pub page crown.
- PARITY: this would be **PARITY GAP 16** (the whole navigation) once Michael decides to build it; it's a big change on
  both, so it should ship on both together, behind a switch, after a beta.

## 3. Server parts that would be needed (plan only, nothing written or run)

Each would be one SQL file, safe to run twice, RLS on every table, run on TEST first, then on live by Michael.

**a) The centre button.** Today's private "I'm here" (26a): the phone compares its location with the pub's, using the
setting `im_here_radius_m`; **the location is never sent**, only "I'm here at this pub" (`ratings_here`). No new
table. Friends' check-in (17a) stays a separate step that you choose, with its own "who sees it".

**b) Pub crown 👑.** A function `pub_crowns(p_pub_ids bigint[])` (and the pub page's single-pub version):
- the person with the **most confirmed prices and approved photos at that pub in the last 30 days**: verified price
  reports + verified confirmations + photos still shown;
- **never** purchases, check-ins, visits, ratings or anything about drinking;
- at least 3 to hold a crown; ties go to whoever got there first;
- the pub's own owner, managers and staff can't hold it (they'd always win);
- the name is the opt-in leaderboard name (`scout_name`), else "Anonymous scout"; never an account id;
- worked out nightly into a small table (`pub_crowns`: pub_id, user_id, count, as_of) so the map can show 👑 cheaply.

**c) Photos.**
- `pub_photos` (id, pub_id, user_id, storage path, width, height, created_at, status: shown / hidden / removed).
  Uploads go through a function that **requires a check-in at that pub in the last 3 hours**, limits size and type
  (JPEG/HEIC/PNG, ≤ 8 MB, resized to 1600 px), **strips the location and camera data**, and allows ~10 a day.
- A Storage bucket for the files; only shown photos are readable.
- `photo_reports` (photo, reporter, reason, created_at): a report hides it for the reporter at once; **3 reports hide it
  for everyone** until QC decides.
- QC kind **`pub_photo`**: Keep it / Remove photo / Remove and stop their uploads (a flag on the uploader).
- `user_blocks` (blocker, blocked): photo lists leave out people you've blocked; it would also stop invites between you.
- Deleting your account deletes your photos and files.

**d) Invites ("Pint with me?").**
- `pint_invites` (id, from_user, to_user, pub_id, meet_at, note ≤ 80 characters, answer: yes / maybe / cant / null,
  created_at, answered_at).
- **Only between accepted friends**, not to anyone blocked; ~10 a day; expires after the meeting time.
- **No money fields, ever**: no price, credit, voucher or pint attached. The note is plain text.
- The sender and the friend can read it; only the friend can answer.
- Push notification to the app; on the web, a "Pint with me?" list in Me.

**e) Ratings: freshness (phase 1).** *Written by Chat 2 as `45a-pint-freshness.sql` (pint-scraper branch
`pint-freshness`, 16 Dec; not on live yet): `pint_ratings.freshness` null or 0 = flat, 1 = OK, 2 = fresh; `rate_pint(...,
p_freshness int default null)`, left out of the call when nothing is chosen (the earlier value is kept). The web sends it
only when chosen and shows the foam when `LIVE_SQL.freshness` is true.* Original plan: A `freshness smallint` (0–2, null = not given) on pint ratings, and a
`p_freshness` on `rate_pint` (default null, so old callers keep working). Chat 2 writes it. **The server stays 0–10**
(`rate_pint` / `rate_pub` already take 0–10); the glass is 1–10 (Michael, 16 Dec), so no change.

**Also (Chat 2, 16 Dec):** deleting an account (20a) must delete invites, blocks and crowns too, not only photos.
"Pint with me?" follows the Rounds rule: never nudge anyone to drink (no reminders, re-sends, streaks or "you haven't
been out"). Friends are 18+ already. The crown leaves out the owner, managers and staff with the 39a tables, and
counts photos only after the 3-report window. **Crown opt-out (phase 2):** a setting "Show me as a pub's top Price
Scout", on by default; off = the next person holds the crown. **The app has no push notifications today**: invites
would need APNs (an Apple key as a Supabase secret, a device-token table with RLS, an Edge Function, the permission
prompt), about 2 days on the server and 1 on the app, and it's a security item (a new secret).

## 4. Things to decide or check (high-stakes: legal)

- **Photos and invites make Pint Trader a "user-to-user service"** under the UK Online Safety Act (people can share
  content with each other). That brings duties: an illegal-content risk assessment, a way to report, acting on reports,
  terms that say what's allowed, and children's access checks. **A question for the lawyer before photos or invites
  go live.**
- **Photos of people:** "Shows people who didn't agree" is a report reason; the upload screen should say "Photos of the
  pub and the pints. Ask before including people." Consider no faces at all.
- **Alcohol rules:** the crown is about prices and photos, invites carry no drink or money, and the pour is a rating
  (not a drinking game). Pour-to-rate copy must never suggest drinking more or faster. Worth one more read against the
  Portman Group code before launch.
- **Haptics on the web:** iPhone Safari can't vibrate, so the tick works on Android only (the app gets real haptics).
- **Location:** the centre button asks for location the moment it's tapped. That's the point of it, but the first-time
  browser prompt should come after a one-line "To check you in, Pint Trader needs your location once".

## 5. Rough sizes (realistic, after the SQL is approved)

| Part | Web | App | Server |
|---|---|---|---|
| Navigation (tabs, picture, Wallet in Me, For you sheet) | 2–3 days | 3–4 days | none |
| Centre button + check-in + actions | 1 day | 1–2 days | none |
| Pour to rate + freshness | 1 day | 1–2 days | ½ day |
| Pint with me? + answers + notifications | 2 days | 3 days | 1–2 days |
| Photos + Report/Block + QC queue | 3 days | 3 days | 2–3 days |
| Crown on the pub page and map | 1 day | 1 day | 1 day |
| Tests, screenshots, both themes, contrast | 2 days | 2 days | 1 day |

## 6. Run the prototype

On the Mac, in Terminal: `cd ~/Projects/pint-web-nav-proto && npm run proto` (or `npm run proto dark`). A phone-sized
Chrome window opens, signed in as test account A and "standing" at The Lamplighter (test), so the 🍺 can check in. Close
the window to stop. Don't use it while tests are running: they share the test project. Pretend data lives in the window
and is gone when you close it. The screens you already know (Market, Wallet, I'm here) are real and change test data.

_Point 7 of the brief ended "…and open questions for me" (Michael, 16 Dec): section 4 is those questions._
