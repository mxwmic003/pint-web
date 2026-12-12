# Web real-money checkout: plan (9 Dec)

**Status: BUILT 10 Dec (web, section 5), behind `real_money_live`; open on TEST only. Tested with stand-ins for
Stripe and the two money functions (e2e/checkout.spec.ts). Still to do: real Stripe test-card runs once TEST has its
Stripe test keys, confirm-purchase and stripe-webhook deployed, and a test payments account for pub 165 (Michael's
steps), then checkout-stripe.spec.ts. Approved 9 Dec (decisions in section 9).**

The Buy at a pub drink page's price chart (1H/1D/1W/1M, like the app's DrinkMarketView) was added 11 Dec, so no PARITY GAP is left here.

This closes the PARITY GAP: the web can't buy a real pint today. The goal is that buying a pint on the web feels like
the app's **Buy at a pub**: same screens, same wording, same prices, same rules, same Wallet ticket at the end. It goes
live on both together behind the one switch, `real_money_live` (PRE_LAUNCH.md section 7).

---

## 1. What the drinker sees (the same as the app)

1. **Market → Buy a pint.** While `real_money_live` is off, this opens "Buy a practice pint" (as now). When it's on, it
   opens **Buy at a pub**, like the app's Market toggle ("Trade drinks" / "Buy at a pub").
2. **Pick a drink.** The same list as the app's Buy at a pub: type chips, sort (Movers / Traded / Cheapest / A–Z),
   search.
3. **Pick a pub.** The pubs that sell that drink on Pint Trader, cheapest first, with the bar price line. The pub page
   also gets a **Buy** button on each drink. It replaces today's "Buy pints here in the iPhone app (buying isn't on the
   web)".
4. **The Buy a pint screen** (the app's BuyPintView, word for word):
   - the hero: "MARKET PRICE", "▼ DEAL ON NOW" or "LIMITED OFFER · 3 LEFT", the drink, the pub and the price
     (crossed-out normal price on a deal);
   - the "closed tonight, your pint lasts 30 days" note when the pub is shut;
   - the number of pints, 1 to 6 (fewer if a limited offer says so);
   - "Use Pint Trader credit · You have £x";
   - the breakdown: pints, booking fee £0.25, credit used, card pays;
   - "Sold by <pub>. Pint Trader takes the booking for the pub.";
   - the ticket rule: charged now, redeem within 30 days, sell it on before it expires, no refunds for changing your
     mind;
   - the button: "Buy pint · £5.37", or "Buy with credit · £5.37" when credit covers it all.
5. **Pay.** Stripe's own card form opens on the page (see section 3). If the bank asks for a check (3-D Secure), Stripe
   shows it. If credit covers everything, there's no card form at all.
6. **Bought.** "In your Wallet · 2 × Guinness at The Wells for £14.85 · You saved £0.60 · Show the QR code in the
   Wallet at the bar." The ticket is in the web Wallet straight away, as tickets bought in the app already are.

Signed out, the button reads "Sign in on Me to buy pints." (the app says "on the Me tab").

## 2. What already exists and is reused unchanged

The server side is already built for the app, and the web uses the same pieces:

| Piece | What it does | Change for the web |
|---|---|---|
| `create-payment` Edge Function | Prices the order on the server (`quote_pint`), uses credit first, creates the Stripe payment straight to the pub's Stripe account with our fee | CORS only (section 4) |
| `confirm-purchase` Edge Function | Checks with Stripe that the payment went through, then makes the voucher | CORS only |
| `stripe-webhook` | Makes sure the voucher exists even if the page closes mid-payment; handles refunds and disputes | none |
| `quote_pint`, `buy_with_credit`, `record_card_purchase` | The money rules in SQL | none |
| Wallet and voucher pages on the web | Already show tickets with their QR | none |

**The prices and the money split are never worked out in the browser.** The web only shows a preview, as the app does.
The server decides.

## 3. Stripe on the web

- **Stripe's Payment Element**, loaded from Stripe's own address (`js.stripe.com`; Stripe requires this, so it is not
  bundled). The card details go straight from the drinker to Stripe. Our site and our database never see them.
- **Cards only at first**, the same as the app, which doesn't turn on Apple Pay either. Apple Pay and Google Pay on the
  web need Stripe to verify our domain, and that needs a file at the root of the domain. On `mxwmic003.github.io/pint-web`
  we don't own the root, so wallets need a custom domain first. That's a later step, on both app and web together.
- **The publishable key** comes back from `create-payment`, as it does for the app. Nothing Stripe-related is saved in
  pint-web, and `no-secrets.test.ts` keeps it that way.
- **3-D Secure:** we use `redirect: "if_required"`, so most payments finish on the page. If a bank insists on leaving
  the page, Stripe returns to `…/pint-web/?checkout=<payment id>`. That's a normal address, not a `#/` route, because
  Stripe adds its own `?payment_intent=…` and that would break our hash routes. On load, the site sees `checkout=`,
  calls `confirm-purchase` and shows the Bought screen.
- **Closing the tab mid-payment:** the webhook still makes the voucher. The Wallet shows it next time.
- **Double taps:** the Buy button locks while a payment is starting. The same payment is never confirmed twice
  (`record_card_purchase` is already safe to run twice).
- **Content-Security-Policy** (in vite.config.ts) gains only what Stripe documents: `script-src https://js.stripe.com`,
  `frame-src https://js.stripe.com https://hooks.stripe.com`, `connect-src https://api.stripe.com`. The live safety check
  gets a test that nothing else was added.

## 4. Server changes (pint-scraper, Chat 2 owns these; high-stakes: money)

1. **CORS on the money functions.** `create-payment` and `confirm-purchase` don't send browser (CORS) headers today,
   so a browser can't call them. They adopt the existing `_shared/cors.ts`, which already allows only our web address
   and localhost. Without this the web can't pay at all.
2. **A server-side switch check (recommended).** Today `create-payment` takes a payment whatever `real_money_live`
   says. The app's Market hides "Buy at a pub" while it's off, but the pub screen's Buy still works in Stripe test
   mode. Recommended: while the switch is off, `create-payment` refuses **live** card payments. Test-mode payments still
   work, so the test project and the app's test mode keep working. Then a stray button on either side can never take
   real money early.
3. **Currency.** `create-payment` and the webhook's dispute refund are hard-wired to `gbp` and the £0.25 booking fee.
   That's fine for London. Cape Town (ZAR) can't take real money until this reads the city's currency. That is a
   separate item, and it affects the app equally, so it isn't a web gap.
4. **No new SQL.** If Michael wants item 2, it reads the existing `real_money_live` setting, so there's still no new
   SQL file.

## 5. Web changes (pint-web, Chat 1)

- `src/lib/payments.ts`: `startPayment()` and `confirmPurchase()` (the app's Payments.swift), the same booking fee
  constant, and the friendly error messages.
- `src/pages/BuyAtPubPage.tsx` (`#/market/pubs`): the drink list, then the pubs for a drink.
- `src/pages/BuyPintPage.tsx` (`#/buy/:pubId/:drinkId`, optional `?offer=`): the Buy a pint screen, Stripe's card form,
  and the Bought screen.
- `src/lib/stripe.ts`: loads Stripe.js only when someone actually opens a Buy screen (no Stripe code on any other page).
- **The switch:**
  - `MarketPage`: "Buy a pint" goes to Buy at a pub when `pc_rates().real_money_live` is on. That code is already half
    there: `!rate.live`.
  - `PubPage` and the deals: show Buy buttons only when it's on. Until then they keep a practice-only line.
- Wording copied from the app (section 1), so the two stay identical.
- **Not changed:** Wallet, voucher QR, redeeming. The pub still scans the QR in its app.

## 6. Tests

- **Unit:** the credit preview matches the app's rule (credit can't take the card below the minimum); the breakdown
  maths; the switch logic.
- **Browser tests on the TEST project only** (never live), with Stripe **test** keys:
  - card `4000 0082 6000 0000` buys 1 pint, and the ticket appears in the Wallet;
  - card `4000 0025 0000 3155` triggers 3-D Secure, gets approved, and buys;
  - a declined card `4000 0000 0000 0002` shows the bank's message, and nothing is bought;
  - credit covers it all, so there's no card form;
  - signed out, it asks you to sign in;
  - switch off, there are no Buy buttons.
- **Needs from Michael before tests can run:** the TEST project needs Stripe **test** secrets (`STRIPE_SECRET_KEY`,
  `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, all test-mode keys) and the money functions deployed there, plus a
  TEST pub with a test Stripe connected account. Michael sets the secrets himself. They never go in chat.
- **Live safety check (read-only):** the Buy screen isn't reachable while the switch is off, and the CSP has only the
  Stripe additions.

## 7. Legal and money questions for Michael (and the lawyer)

- **Selling alcohol online from the website.** The app and web will now both take payment for alcohol. Is age
  confirmation at the bar enough (the pub checks ID when pouring), or must the web ask "Are you 18 or over?" before
  buying? Recommendation: ask once, saved on the account, on both app and web (parity).
- **Terms and refunds wording** on the web Buy screen are the app's words. The lawyer should read them once for both.
- **Stripe's own rules** for a site selling alcohol tickets on behalf of pubs: worth one question to Stripe support
  before switching to live keys.

## 8. Order and realistic time

1. Michael reads this and decides section 9.
2. Chat 2: CORS on the two functions, plus the switch check if wanted. Deploy to TEST. About half a day.
3. Michael: Stripe test secrets on the TEST project. About 15 minutes.
4. Chat 1: web screens, Stripe form, tests. About 2 days, including getting Stripe's card form to behave in the
   iPhone-style browser tests (it runs in Stripe's own frame, which is the fiddly part).
5. Full test suite, then publish **with the switch off**, so nothing changes for visitors.
6. Launch day: Michael flips `real_money_live` (with Stripe live keys and the lawyer's yes), and app and web go live
   together.

So about **3 working days** end to end, plus however long the Stripe test setup and the lawyer take.

## 9. Decisions (Michael, 9 Dec)

1. **Approved.** Build after the feedback fixes and the k-reference-2 screens, at High.
2. **Yes:** the server refuses live card payments while `real_money_live` is off (test-mode payments still work).
3. **Yes: "Are you 18 or over?"** once per account before the first purchase, on app and web, with "The pub may ask for
   ID at the bar (Challenge 25)." The lawyer gets the question "is a self-declared 18+ check enough for online alcohol
   vouchers?" (ROADMAP.md).
4. **The app's Buy at a pub is hidden on LIVE while the switch is off, and still shown on TEST.** The web does the
   same.

The remaining gaps are in pint-scraper's PARITY.md, in build order, all due before launch. Cape Town real money needs
multi-currency first (PRE_LAUNCH.md section 4).

## Still not on the web after this (other PARITY GAPs, separate plans)

These are outside this plan:

- selling a pint on, and refunds;
- pub owners' payments (Stripe sign-up for pubs);
- "I'd buy here";
- menu and receipt scanning;
Spending Price Scout credit is **covered by this plan**, not a gap. Chat 2 confirmed that reward credit is in the
same balance "Use Pint Trader credit" spends, and earned credit is spent first.
