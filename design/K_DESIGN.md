# Pint Trader – Design K (approved by Michael, 8 Dec 2026)

Follows ~/Projects/enzula-design/ENZULA_DESIGN.md (Enzula Design Standard, v1). This file wins where they differ; the
deliberate differences are listed in "Deliberate exceptions to the Standard" at the end. Audit: `design/STANDARD_AUDIT.md`.

K mixes three earlier concepts, each with **one job**:

- **G (split-flap):** the "PINT TRADER" name, plus the **Market**, which is the trading floor.
- **I (liquid glass):** every other screen. Amber glass with rising bubbles.
- **F (filling pint):** the loader everywhere, and the app icon.

The idea is **"lights on / lights off"**. Most screens are lit amber glass. Opening the Market dims the lights to a black trading board. Both use **one amber** and **one font system**, so the change feels like the bar lights changing, not like switching to another app.

The reference screens are in `k-reference/` (KWelcome, KHome, KMarket, KWallet, KLoader). Open them in a browser. They are the source of truth for layout, spacing and tone. Match them; don't copy their HTML.

---

## 1. Tokens

| Token | Value | Use |
|---|---|---|
| `amber` | `#FFB81C` | THE accent everywhere: Market buttons, ticker, active tab in Market, loader beer, QR ring |
| **LAGER** (light mode) `glass-bg` | gradient 180°: `#2A1706` 0% → `#8A4A08` 45% → `#AC600B` 100% (was `#E08A12` until 13 Dec) | background of all glass screens in light mode |
| **STOUT** (dark mode, 10 Dec) `glass-bg` | gradient 180°: `#0E0806` 0% → `#2A0D10` 32% → **ruby `#4A1219` 52%** (stout held to the light) → `#3A1A10` 76% → `#4A2412` 100%, under a **creamy head glow** at the top: radial 130% × 42% at the top centre, `rgba(255,228,188,.2)` → `.07` at 45% → clear at 75% | glass screens in dark mode. **The Market stays the board in both modes** |
| `glass-card` | LAGER: fill `rgba(26,15,5,.42)`, 1px border `rgba(255,255,255,.25)`. STOUT: fill `rgba(255,236,205,.08)`, border `rgba(255,236,205,.18)`. Blur 22, radius 24 | normal cards on glass |
| `glass-hero` | LAGER: fill `rgba(255,255,255,.18)`, border `rgba(255,255,255,.5)`. STOUT: fill `rgba(255,236,205,.12)`, border `rgba(255,236,205,.32)`. Both on a `rgba(26,15,5,.62)` tint, blur 22, radius 24–26 | the one key card per screen ("You're near", the Wallet pint) |
| `on-glass` | LAGER: `#FFFFFF`; secondary `#FFE7B0` / `#F7D9A8`. STOUT: `#FFF3E0`; muted `#E8CBA0` | text on glass |
| STOUT card tints (10 Dec, the same as the app) | **only stand-alone cards** get a warm tint: Home's "Cheapest … near you" **ruby** `rgba(178,52,64,.2)` border `rgba(255,176,176,.24)`; Your month's Drinks by day **ruby** and Average pint **tan** `rgba(214,164,108,.16)` border `rgba(255,222,176,.26)` (classes `k-tint-ruby`, `k-tint-tan`). **Lists and forms keep the one card colour** (cream, the `glass-card` above). A spare **amber** `rgba(196,112,48,.16)` border `rgba(255,204,150,.24)` is defined and tested but unused. Hero, ticket and portfolio cards keep their own colours. Text, muted and bad-news colours pass 4.5:1 on every tint over every stop (kContrast.test.ts) | dark mode only |
| STOUT extras | tab bar `rgba(14,8,6,.72)`; sheets `#1A0D07`; solid cards (reduce transparency) `#24120A`; Welcome's button panel `rgba(255,236,205,.08)` | dark mode only |
| page behind (overscroll, 9 Dec) | the gradient's **top** colour: LAGER `#2A1706`, STOUT `#3E342A` (the head, 10 Dec), board `#0A0907`. The gradient is a layer **fixed to the screen**, so pulling down past the top (or up past the bottom) shows the same colour run, never a band of another colour. The browser/status-bar colour (theme-color) matches: `#2A1706` light, `#3E342A` dark | `html`/window background |
| `board-bg` | `#0A0907` | Market background (always dark, in both modes) |
| `board-row` | `#151310`, border `#24211B`/`#2A261F`, radius 10 (rows), 16 (cards) | Market rows and cards |
| `on-board` | `#FFF6E0`; muted `#9A9284` | text in the Market |
| `up` / `down` | up **green `#3DDC84`** ▲, down **red `#FF6B6B`** ▼ *(9 Dec, Michael; replaces amber/blue)* | every price change or %: Market rows, ticker, portfolio, Home's portfolio card. **Always with the arrow**, never colour alone. On glass screens an up/down value sits on a dark pill (`rgba(10,9,7,.88)`) or a dark card so it stays readable; every pair is in the contrast test. Bad news that isn't a price move (outbid, rejected, errors) is **cream `#FFE1C2` on glass** (no pill; red on glass always means a price fell) and **red `#FF6B6B` on the board**; good news is blue (`#D2E9FF` on glass, `#6CB8FF` on the board). Order books show buyers green and sellers red |
| `primary-btn` (glass) | white fill, text `#3A1F04`, height 56, radius 16, weight 800 | Sign up, I'm here, Use at the bar |
| `primary-btn` (board) | amber fill, text `#0A0907`, radius 12 | Buy a pint |
| `secondary-btn` (glass) | `rgba(255,255,255,.14)` + white 1px border `.55` + blur | Continue as guest |

## 2. Type

- **Archivo** (400–800) for all text. Headings are 800 with letter-spacing -0.02em (screen titles 28).
- **Space Mono** (400/700) **only** for numbers, prices, codes, tickers, small caps labels (letter-spacing 0.12–0.22em) and the city chip.
- Both fonts are under the SIL Open Font License. **Self-host or bundle them**, and never load them from Google's servers (UK GDPR: that sends visitors' IPs to Google).
- On iOS, Dynamic Type must still work. Scale with relative sizes and don't fix font sizes.

## 3. Signature components

**Split-flap name (`FlapText`)**
- Each letter is a tile: radius 5, background split top `#232019` / a 2% black seam / bottom `#1B1813`, text `#FFF6E0` in Space Mono 700.
- **Departures board (9 Dec, Michael):** each tile cycles through random letters before landing on its own, staggered left to right, like an old airport board (concept G). Tile number *n* (0 = the first letter) flips about **6 + 2 × n** times at **~70 ms** a flip, so "PINT TRADER" lands in under 2 s.
- Use it for "PINT TRADER" on Welcome (two rows, large) and in the Home header (one row, small), and for "MARKET" on the Market header.
- It runs **when the screen opens**, and on **Home and Welcome again every 20 seconds** while the screen is showing (9 Dec; paused while the app/tab is in the background; never with reduced motion). Market runs it once.
- For screen readers, it's ordinary text ("Pint Trader"). The individual tiles are hidden from them.

**Filling pint (`PourLoader` / logo)**
- An SVG glass (path in the references, viewBox 104×140), white outline on glass and amber outline on the board.
- Amber beer rises (scaleY 0→1, ~1.8 s), the white foam head settles, and 3 small bubbles rise.
- It's used as **the only loading indicator** (it replaces every spinner), the Welcome hero, and the small logo before the name on Home.
- The Welcome hero and the Home logo pour once when the screen opens and **again every 20 seconds** with the name (9 Dec; same rules: only while showing, never with reduced motion).
- With reduced motion it shows a full pint, still.

**Bubbles**
- LAGER (light mode): 3–4 white circles at 32% opacity, 6–11 px, **rising** over ~6 s at staggered times.
- STOUT (dark mode, 9 Dec): the same circles in cream `rgba(255,236,205,.28)`, **drifting slowly down** over ~14 s (the Guinness surge).
- Behind the content on glass screens only. Never in the Market.
- They're decorative only: hidden from screen readers and paused for reduced motion and low power mode.

**Ask bubble**
- A 56 px circle, bottom-right, 20 px from the edge, sitting just above the tab bar.
- Glass: white with a dark brown icon. Board: `#1B1813` with an amber icon.
- The chat-plus-sparkle icon opens the Ask sheet.
- It never covers content: scroll views get bottom padding for it.

**Tab bar**
- A floating bar with radius 22, height 66, 12 px from the sides.
- On glass: `rgba(26,15,5,.55)` + blur, with the active tab white.
- In the Market: `#0E0C09`, with the active tab amber.
- **"Lights dim" (9 Dec):** moving between a glass screen and the Market is a real **400 ms crossfade** (ease): the old screen fades out while the board fades in, in one go, **never a blank frame**. If the Market's data is still loading, the board shows at once with the pour loader. Web: the View Transitions API (fallback: the dark layer fades on its own); iOS: a crossfade transition. Reduced motion: an instant switch.
- **While typing** (the phone keyboard is up), the tab bar and the Ask bubble step aside (9 Dec).

**Me panels (9 Dec)**
- Every Me panel that opens something is **one tappable card**: the whole card is the link, **no underlined words**, the chevron `›` on the right (vertically centred), a light highlight on hover (mouse only, so it never sticks after a tap) and a press (scale .98) when tapped.

**Explore header and the map (10 Dec, replaces 9 Dec)**
- **"🍻 Plan a crawl"** is a glass chip under the "Explore" title (44 px, fully rounded). On the map it sits top-left.
- **The List | Map switch floats bottom-centre, just above the tab bar**, on the list and on the map: a segmented pill,
  solid dark (`rgba(26,15,5,.94)`, 1 px `rgba(255,255,255,.45)` border, soft shadow), the current side white with
  `--k-btn-glass-text`, the other side white text; buttons 40 px high inside a 3 px padding. `aria-pressed` marks the
  current side. The list leaves room for it at the bottom; on the list the Ask bubble sits to its right, never under it.
- On the map the switch has **its own strip under the map** (the map stops 56 px above the tab bar), so it never covers
  a pin, a button or the map's credit. The map's own buttons (**Filters, Sun's out, Find me 📍**) are **one column on
  the right**, below the chip, solid dark with white text. **No Ask bubble on the map.**

**Map pins: the beer mug (11 Dec, Michael; replaces the 10 Dec pint glasses; the same in the app)**
- Every pub is a small **beer mug (stein), handle on the right**, drawn from one shared drawing so app and web are
  identical: `design/map-mug.svg` (viewBox 24×28; body `M3.5 5 H15.5 A1.5 1.5 0 0 1 17 6.5 V23 A3 3 0 0 1 14 26 H5 A3 3 0 0 1 2 23 V6.5 A1.5 1.5 0 0 1 3.5 5 Z`,
  handle `M17 9.5 H19.5 A3 3 0 0 1 22.5 12.5 V16.5 A3 3 0 0 1 19.5 19.5 H17`). Our own drawing, not Apple's SF Symbol
  (SF Symbols may only be used on Apple platforms). Web: `mugSvg()` in `src/lib/pinFill.ts`.
- Outline 2 px: **black `#1A1206` on light map tiles, cream `#FFF3E0` on dark (stout)**. Inside: white .94 (light) / cream .16 (dark).
- Amber beer `#FFB81C` rises with the measure (y = 25.5 − level × 18.5, level 0.06–1), with a **white head** 2.2 high on
  top. **Empty mug = no data.**
- Priced pubs (the 40 best at street zoom): the price **beside the mug** in **Space Mono** 12, `#2A1706` on a white pill
  with a 2 px amber border.
- **Clusters**: a full mug with the count on the body in Space Mono bold `#2A1706`, 32 / 36 / 40 tall (under 10 / 10–49 / 50+).
- **Selected** pin: 34 tall instead of 28, with an **amber ring** (handle and body stroked 5.5 wide in amber behind the outline).
- At least **28 px tall** with a **44 px tap area**. The beer pours in over 0.45 s (ease-out); **reduced motion: no pour**.
- **Bounty ×2** (12 Dec, Michael: so Cape Town testers know where to report): outside London, a pub with no price checked in
  30 days (`rewards_is_bounty`) has a small amber **"×2" pill** at the mug's bottom-left (Space Mono 9 bold, `#2A1706`
  text and 1 px outline); screen readers add ", bounty: double Price Scout points". **London's map has no ×2** (its
  unpriced pubs are still bounties: the list and the pub page say so). Same in the app (`BountyMark`).
- **How full = Filters › "Fill shows: Price / Rating / Busy"** (map only, remembered on the device; Price by default):
  Price = cheaper is fuller, against the other pubs on screen; Rating = the pub's score out of 10; Busy = people there in
  the last 2 hours from Pint Trader check-ins and "I'm here" (`pub_busy_levels`, 41a). **Busy only shows once the server
  says there's enough data**; a pub without data is empty ("not enough data", never "quiet").
- **The key**: bottom-left of the map, above the map's credit, solid dark `rgba(26,15,5,.94)` with white 12 px text and
  a full and an empty mug, 18 tall: Price "Fuller = cheaper / Empty = no price yet"; Rating "Fuller = rated higher / Empty = not rated
  enough yet"; Busy "Fuller = busier now / Empty = not enough data". Screen readers hear the pub, its price and ", rated
  8.2" / ", packed now" / ", not enough data on how busy".

**Ticker (Market only)**
- A single-line strip of Space Mono 13 in amber, scrolling slowly (~18 s a loop), with thin `#2A261F` rules above and below.
- Each item's move is green ▲ / red ▼, and its price ticks over like the price rows when it changes (9 Dec).
- With reduced motion it doesn't scroll; it shows the first items, and you can scroll it by hand.

**Price rows (Market)**
- Three columns, DRINK · MARKET · TODAY (see section 5), each row 46 px high, all in Space Mono.
- **When a price updates (9 Dec):** only the changed digits tick over through the numbers to the new value (counting up, 9 wraps to 0; the same flap effect), the whole change **under 1 s**; the % beside it updates in green/red. Same on the ticker. **Never on first load**, only on a real change.

**Signature opening (Standard v1.2 §5.4, with §5.1 #12 and #13): built to Michael's approved demo (2 Jan 2027), on branch `opening`; waiting for Michael's OK on the recording before release.**
Code: engine `src/lib/opening.ts` (timings, ring, springs, swing; unit tests), drawing `src/components/SignatureOpening.tsx`,
art `src/assets/opening/*.svg` (one file per piece + the glass). Recordings: `design/concepts/opening/opening-small-phone.mp4`,
`opening-large-phone.mp4`, `opening-desktop.mp4` (`record-app.mjs`). Welcome screen only, never inside the app.
- **Hero object:** a full pint glass, half off the bottom edge, with the **+** on its rim.
- **The pieces:** pint icon, pub sign, price tag, move ticket, crown. Each owns one cell of a row on the board.
- **1. Sprout:** the + (or the first visit) sends each piece up out of the glass in a high arc (~0.6 × the glass width
  above the rim), ~30 ms apart, each growing from 25 %.
- **2. Orbit:** they join a flattened ring centred just below the + (half-width 0.85 × the glass, height 0.38 of that),
  1.5 turns over 3.45 s, ease-in-out. Front half in front of the glass and slightly bigger; back half behind it and smaller.
- **3. Dangle:** every piece follows its target through a spring (95/11 orbiting, 170/16 landing), so it lags and overshoots
  a little, and swings like a pendulum hung 8 % down from its top edge (tilts against its sideways speed, max ±38°,
  damped spring 60/7). While orbiting it bobs ±5 px on its own phase.
- **4. Populate:** after the turns, pieces leave one at a time (45 ms apart, row by row) in a gentle arc (850 ms) to their
  own cell on **Cheapest near you**. As each lands it settles and fades (220 ms) and its cell fills: the pub name
  text-decodes (§5.1 #13, 520 ms), the price flaps in (§5.1 #12, 45 ms a flip, tile i lands after 4 + 2i flips), the move
  shows green ▲ / red ▼, the crown pops in. Cells only fill when their own piece lands.
- **The line:** "Your ~~round~~ pint, priced live." (typed 90 ms a letter, a 700 ms pause, "round" struck, 700 ms, then the
  rest at 70 ms a letter). **Sentence:** "Find the best-priced pint near you, rate it by pouring a glass, and trade pint
  prices for fun." **Button:** "Let's begin" (later visits: "Continue"); it brings up the welcome's choices.
- **Timing:** about 10.3 s the first time (glass rises 0–0.9 s, + pulses 0.9–2 s, sprout 2–3.15 s, orbit 3.15–6.6 s, populate
  from 6.6 s, sentence and button ~1 s after the last cell); later visits ~2.5 s (no orbit). Tap anywhere, Skip or Escape
  fills the board at once. Reduce Motion: a fade with the board already filled and the line whole.
- **The board:** clearly labelled SAMPLE PRICES rows for the city (London in £, Cape Town in R): a first visitor has no data
  of their own (§5.4 item 8).
- **Screens:** ring and pieces scale to the glass and screen (never below 68 %) and the ring is clamped to stay on screen.
- **One loop:** one requestAnimationFrame loop draws everything; the physics runs in fixed 1/120 s steps, so 60 and 120 fps
  look the same. Chat 2 matches these numbers in the app (TimelineView / CADisplayLink).
- **Haptics (app):** light as the + pulses, and a light one as each row completes.
- The earlier tap-and-pour concept (`opening-concept.html`, `opening-day.mp4`, `opening-night.mp4`) is replaced by this.

## 4. Which screens get which look

| Screen | Look |
|---|---|
| Welcome, sign-in/up, Home, Explore (map sheet + lists), Pub page, Wallet, Me and all its sub-pages, Friends, Price Scout | **Glass** (lights on) |
| Market, trading detail, order book, auctions, portfolio, "Where your PC went" | **Board** (lights off) |
| Pub crawls / Plan my night / events | **Glass for now.** Concept J (neon on brick) is reserved for these later. **Don't build J.** Just keep these screens in their own group so they can be reskinned on their own |
| Admin /admin (web only) | Leave plain. Not part of K |
| Map tiles | Keep the current map style. Pins and clusters are beer mugs with amber beer (see Map pins) |

**Switching between them:** going into the Market fades the background from glass to board over ~400 ms (the "lights dim"), and leaving it fades back. With reduced motion, it switches instantly.

## 5. Must-keep behaviour (from Michael's tests; don't lose these in the reskin)

- Welcome has three clear choices: **Sign up**, **Continue as guest**, and **I already have an account · Sign in**.
- The city chip ("LONDON ▾") is picked on the device, with the note "Picked on your phone. Your location is never sent."
- Home has the **"You have N pints here"** line on the "You're near" card.
- The Wallet pint card has the QR, a **tap-to-copy code** with a 30-second ring, "Tap the code to copy · new code every 30 s", and a big **Use at the bar** button.
- Practice money always shows as **"PC 88.30 ≈ £88.30 practice value, not real money"** (the city's currency, at the
  server's `pc_rate`, 1.00 for now; from `pc_rates()`), with a **Where it went** link. "Practice money, worth nothing in
  real £" stays visible in the Market. *(Updated 9 Dec, Michael: replaces "PC 88.30 · practice £".)*
- **Market price column (9 Dec):** the middle column header is **"MARKET"** and its values read **"5.12 PC"**. At launch
  (`real_money_live` = 1 in `pc_rates()`) the same column shows **"£5.12"** (PC are 1:1 with the city's currency), so the
  layout never changes.
- **Bar price line (9 Dec)** under each Market drink: **"At the bar from £4.95 · The Lamplighter ›"** (the pub name
  truncates if long; never "tonight"). The price is the cheapest **confirmed** price near you (worked out on the device
  from `cheapest_pubs_for_drink(p_drink_name, p_city_id, p_limit)`; the location is never sent), falling back to the
  whole city. Tapping it opens **"Where to get <drink>"**: the cheapest pubs for that drink with price, distance, last
  confirmed and the Reliable label; each row opens the pub page. Same screen on app and web.
- **Parity (9 Dec):** the app and the web are identical, same features and same screens (including "Buy a pint" with
  practice credits). Real-money buying and using pints go live on both together at launch, behind one switch.
- PRACTICE badges stay on practice pints and auctions.
- Me panels can be tapped anywhere on the whole card.

- **After signing in or signing up, you land on Home**, not Me (9 Dec). (Sign-up that needs an email confirmation stays
  on the "check your email" message.)
- Home's **Pint Stats** row has one chevron `›` only, no 📈 (9 Dec).

## 6. Accessibility (non-negotiable)

- **Contrast:** body text needs 4.5:1, and large text and icons need 3:1. The bottom of the glass gradient is `#AC600B` (13 Dec; it was `#E08A12`, 2.7:1 for white): white body text passes straight on the gradient (4.75:1). **Cream (`#FFE7B0`) is for cards only**: on the gradient it's 3.9:1. Text on white or light surfaces is always dark ink (`#3A1F04` / `#2A1706`), never white, cream or amber. Checked by `src/lib/kContrast.test.ts` (tokens, `npm test`) and `e2e/contrast.spec.ts` (every screen, axe-core + pixels).
- **Reduced motion:** with reduced motion on (both platforms), there's no flipping, ticking, cycling letters, pouring, bubbles, ticker scroll or fade. The final letters and numbers show at once.
- **Glass blur:** if "Reduce transparency" is on (iOS, and the `prefers-reduced-transparency` setting on the web), use solid fills (`#3A2008` for cards) instead of blur.
- All buttons are at least 44×44, and the focus styles show on glass and board.
- Colour is never the only signal (arrows on prices, text on badges).

## 7. App icon

- **Now (since 10 Dec), the same on the app and the web: a black tile `#0A0907` with the amber pint** (outline
  `#FFF3E0`, beer `#FFB81C`, white foam head, three `#FFE7A8` bubbles). The app's main, dark and tinted icons are all
  this black tile; the web's Home Screen icons and the light-mode browser tab use it too. The amber tile below is
  history (9 Dec), kept for the record.

- **9 Dec (Michael):** a **plain amber tile `#FFB81C`** with a big full pint filling most of it (the glass is ~80% of the tile's height): outline `#2A1706`, beer `#E08A12`, white foam head, three `#FFE7A8` bubbles. Source: `design/icon/k-icon.svg`.
- **Dark version:** the same pint with a **transparent background** (outline `#FFF3E0`, beer `#FFB81C`), for iOS dark icons, where the system adds its own dark tile: `design/icon/k-icon-dark.svg` / `k-icon-dark-1024.png`. On the web it's the browser-tab icon in dark mode (web Home Screen icons can't switch with dark mode).
- iOS also has a **tinted** version (a single-colour version of the pint).
- **10 Dec (Michael): the web's Home Screen icon is a black tile `#0A0907` with the amber pint** (the dark version's
  pint: outline `#FFF3E0`, beer `#FFB81C`, white head, `#FFE7A8` bubbles), the same as the app's icons (main, dark and tinted are all this black tile since 10 Dec). iOS fills a
  see-through web icon with black anyway, so it's drawn on black on purpose. Source: `design/icon/k-icon-black.svg` and
  `k-icon-black-maskable.svg`; the light-mode browser tab uses it too. The manifest's `background_color` is `#0A0907`.
- On the web: apple-touch-icon at 180, manifest icons at 192 and 512, plus a 512 maskable version (a smaller pint, inside Android's round safe zone), with `theme_color #2A1706` (the browser bar) and `background_color #0A0907` (the black tile). Made by `node scripts/make-icons.mjs`.

## 8. k-reference-2 screens (10 Dec)

References: `design/k-reference-2/` (KPub, KMe, KPassport, KYourMonth, KFriends and `overview.png`). Screenshots in
`design/k-screenshots/extra/` (light and dark). Every behaviour the screens had before is kept.

- **KPub:** the header with **I'm here** (it scrolls to the rating box and starts the "I'm here" check), the address,
  Open now and Directions, and the score line ("7.8 / 10 · 12 ratings · 4 verified", or "No score yet"). Chips for what's
  showing and up to 4 confirmed features. **In your Wallet** ("You have N pints here", Use at the bar). **Prices at the
  bar**: each price with its deal, how sure we are ("Needs a check" when old), and the practice **MARKET** price with
  today's move; a row opens the drink's market page when it trades. **Seen a price here?** with BOUNTY ×2, the photo
  buttons and Report a price.
- **KMe:** initials, name, the gear; tiles **Pubs / Prices / Points**; every card carries a live one-line summary
  (passport, month, crawls, Price Scout, Pint IOUs, Friends). The **credibility band** shows only on your own Me page,
  and stays hidden until there is a credibility score (Recommendations 1b, on hold).
- **KPassport:** the city line "London 12 / 40" (areas with at least 3 pubs) and "Next stamp: a pint in X"; a grid of
  stamped area tiles and dashed "?" tiles; the counts, badges and stamp lists below as before.
- **KYourMonth:** "December so far" with the month picker; tiles **Drinks / Units / Spent**; Drinks by day; the
  average pint with "31p cheaper than Nov" in **neutral amber** (never green or red: spending less isn't a score).
  Spent, by day and average come from your Wallet tickets (refunded or cancelled ones left out, London days).
- **KFriends:** a "Checked in at …" card with Check out (or "📍 Check in at a pub"); the **Pint IOUs** summary card;
  feed items as cards with initials and a link to the pub. The reference's "seat saved" card is left out: the web has no
  "my saved seat" read yet.

## Deliberate exceptions to the Standard (23 Dec 2026)

Where Design K chose differently from the Enzula Design Standard on purpose. Anything not listed here follows the
Standard. Items marked *to decide* are open questions for Michael (see `design/STANDARD_AUDIT.md`).

- **Liquid glass panels (§8 tell "liquid glass with no purpose").** Kept: the glass is concept I, the "lights on" half
  of Design K, and has a job (lights on = glass, lights off = the Market board). Solid fills with Reduce Transparency.
- **Green ▲ / red ▼ for price moves (§8 tell "neon colours").** Kept: trading convention (9 Dec, Michael), always with
  the arrow, never colour alone, every pair in the contrast test.
- **The pour loader and skeletons (§5.1 #5).** Decided 24 Dec (Michael, design batch 1; the same on the app): grey
  skeletons in the final layout for every loading list and card (`src/components/Skeleton.tsx`), crossfading into the
  content; the pour stays the full-screen loader only (Welcome, the two-step check). Bones are ink at 14% alpha
  (§2.4), breathing slowly; still with Reduce Motion.
- **Design K's own timings (§5 motion tokens).** Kept (24 Dec, design batch 1): every UI transition uses
  `--motion-micro / standard / expressive / exit` (the same values as the app's KMotion), but the signature loops and
  ticks keep their own: the split-flap tick (60–70 ms), the pour (1.8 s loop), the bubbles (6 s / 14 s), the Market
  ticker (18 s), the QR countdown ring (1 s linear, real time) and "lights dim" (400 ms crossfade, 9 Dec). All of them
  stop with Reduce Motion. `src/lib/motion.test.ts` fails on any other raw duration.
- **Icons (§3).** Done 24 Dec (design batch 1): one drawn line set (`src/components/k/Icon.tsx`, 24 px grid, round
  caps, stroke 2 / 2.5 beside bold labels), not Lucide; the centre button and pint badges use the K filling-pint glass.
  Still emoji on purpose: 📍 in button labels ("📍 Find the pub I'm at" and the like: Michael's list didn't include it,
  and the labels are what screen readers say), ⭐ in ratings, and the passport stamps. The Ask icon lost its sparkle.
- **Split-flap name and pour repeating every 20 s on Home and Welcome (§1.3 "small moments, not wallpaper").** Kept:
  Michael's 9 Dec choice; paused in the background and off with Reduce Motion. *To decide* whether Home keeps the repeat.
- **Bubbles behind every glass screen (§1.3).** *To decide*: the Standard keeps personality to welcome, loading and one
  hero screen.
- **Screenshots in `design/k-screenshots/<topic-date>/` (§0 says `design/screenshots/`).** Kept: years of history live
  there; new UI work saves before/after pairs in the same tree.
- **Appearance is labelled System / Light / Dark (§1.7 says Auto / Day / Night).** Same three choices; the labels
  match the app. *To decide* with Chat 2 whether both rename.
- **"—" as an empty value in stat cards (§3 "no em dashes").** A placeholder, not prose. *To decide*: "No data yet".

