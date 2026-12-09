# Pint Trader – Design K (approved by Michael, 8 Dec 2026)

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
| `glass-bg` (light) | gradient 180°: `#2A1706` 0% → `#8A4A08` 45% → `#E08A12` 100% | background of all glass screens |
| `glass-bg` (dark mode) | gradient 180°: `#140B03` 0% → `#4A2805` 50% → `#8A4A08` 100% | glass screens when the system is in dark mode |
| `glass-card` | fill `rgba(26,15,5,.42)`, 1px border `rgba(255,255,255,.25)`, blur 22, radius 24 | normal cards on glass |
| `glass-hero` | fill `rgba(255,255,255,.18)`, 1px border `rgba(255,255,255,.5)`, blur 22, radius 24–26 | the one key card per screen ("You're near", the Wallet pint) |
| `on-glass` | `#FFFFFF`; secondary `#FFE7B0` / `#F7D9A8` | text on glass |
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
- It runs **when the screen opens**, and on Home **again every 60 seconds** while Home is open (not while the app/tab is in the background). Welcome and Market run it once.
- For screen readers, it's ordinary text ("Pint Trader"). The individual tiles are hidden from them.

**Filling pint (`PourLoader` / logo)**
- An SVG glass (path in the references, viewBox 104×140), white outline on glass and amber outline on the board.
- Amber beer rises (scaleY 0→1, ~1.8 s), the white foam head settles, and 3 small bubbles rise.
- It's used as **the only loading indicator** (it replaces every spinner), the Welcome hero, and the small logo before the name on Home.
- With reduced motion it shows a full pint, still.

**Rising bubbles**
- 3–4 white circles at 32% opacity, 6–11 px, drifting up over ~6 s at staggered times, behind the content on glass screens only. Never in the Market.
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

**Ticker (Market only)**
- A single-line strip of Space Mono 13 in amber, scrolling slowly (~18 s a loop), with thin `#2A261F` rules above and below.
- Each item's move is green ▲ / red ▼, and its price ticks over like the price rows when it changes (9 Dec).
- With reduced motion it doesn't scroll; it shows the first items, and you can scroll it by hand.

**Price rows (Market)**
- Three columns, DRINK · MARKET · TODAY (see section 5), each row 46 px high, all in Space Mono.
- **When a price updates (9 Dec):** only the changed digits tick over through the numbers to the new value (counting up, 9 wraps to 0; the same flap effect), the whole change **under 1 s**; the % beside it updates in green/red. Same on the ticker. **Never on first load**, only on a real change.

## 4. Which screens get which look

| Screen | Look |
|---|---|
| Welcome, sign-in/up, Home, Explore (map sheet + lists), Pub page, Wallet, Me and all its sub-pages, Friends, Price Scout | **Glass** (lights on) |
| Market, trading detail, order book, auctions, portfolio, "Where your PC went" | **Board** (lights off) |
| Pub crawls / Plan my night / events | **Glass for now.** Concept J (neon on brick) is reserved for these later. **Don't build J.** Just keep these screens in their own group so they can be reskinned on their own |
| Admin /admin (web only) | Leave plain. Not part of K |
| Map tiles | Keep the current map style. Pins and clusters use amber |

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

## 6. Accessibility (non-negotiable)

- **Contrast:** body text needs 4.5:1, and large text and icons need 3:1. The bottom of the glass gradient (`#E08A12`) is too light for white body text. Text there must sit on a `glass-card` scrim, or the gradient must be darker behind it. **Add an automated contrast check** for the token pairs.
- **Reduced motion:** with reduced motion on (both platforms), there's no flipping, ticking, cycling letters, pouring, bubbles, ticker scroll or fade. The final letters and numbers show at once.
- **Glass blur:** if "Reduce transparency" is on (iOS, and the `prefers-reduced-transparency` setting on the web), use solid fills (`#3A2008` for cards) instead of blur.
- All buttons are at least 44×44, and the focus styles show on glass and board.
- Colour is never the only signal (arrows on prices, text on badges).

## 7. App icon

- The amber gradient tile (160°, `#8A4A08` → `#E08A12`) with the white-outline filling pint, full, with its foam head.
- On iOS there are three versions: **default** (amber), **dark** (`#0A0907` tile with an amber outline) and **tinted** (a single-colour version of the pint).
- On the web: apple-touch-icon at 180, manifest icons at 192 and 512, plus a 512 maskable version (pint inside the safe zone), with `theme_color #2A1706` and `background_color #2A1706`.
