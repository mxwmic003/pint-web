# Privacy policy: DRAFT, UNDER LEGAL REVIEW

The page at `#/privacy` (`src/pages/PrivacyPage.tsx`) is a draft written 30 Dec 2026 at Michael's request, for the
lawyer to review. The page itself doesn't say "draft" (Michael's instruction); this file does.

Points for the lawyer and for Michael:
1. **Business details:** "Enzula Ltd in the United Kingdom". Company number and registered address to add (§9.1.17).
2. **Retention periods** are reasonable defaults, not yet confirmed with the server: 30 days after account deletion or
   turning learning off (Chat 2 to confirm the server does this), purchase records "usually 6 years", backups "a short
   time", error reports and security records "up to 90 days" (Sentry's default retention).
3. **Price reports after you leave** stay on the price list without your name: confirm that's what account deletion does.
4. **Processors and transfers:** Stripe, Anthropic, Google (Gmail), Sentry, Cloudflare, GitHub, Tailscale, OpenFreeMap.
   US transfers stated as covered by UK IDTA/Addendum or the UK–US data bridge: check each provider's terms.
5. **Lawful bases** as listed on the page (contract, consent, legitimate interest, legal obligation).
6. **Age 18+**: is age checked anywhere? Today it isn't.
7. **POPIA** (South Africa, Cape Town testers): not covered yet.
8. **Assistant location:** a rough position (about 100 m) is sent with an assistant question only if the browser already
   knows it. Confirm whether the server passes it to Anthropic.
9. Cookie notice: no advertising/tracking cookies; Turnstile, Stripe.js and Sentry may set their own. Banner needed?

## Added 31 Dec 2026 (facts from Chat 2, inbox 31 Dec 14:05)

10. **Backups:** the page says "deleted after 14 days". Exception today: three 28–30 Dec backups kept on Michael's
    instruction. Delete them, or the page must say so.
11. **Sign-up and password emails** go through Michael's Gmail, so a copy stays in its Sent folder until deleted. Needs a
    rule (for example a filter that deletes them after 30 days), or the page must say so.
12. **Server access log** (internet addresses and pages asked for): rolls at 10 MB, five old files (about 2–4 weeks now).
    The page says "error reports and security records: up to 90 days"; a fixed limit would be better.
13. **Sentry** keeps crash reports for its plan's period: check it's within 90 days.
14. **Purchase records and price reports** are kept without the account (UK company records, 6 years).
15. **The taste opt-in's approved words** say "the pubs you look at", but the server doesn't learn from pubs looked at
    (only ratings, notes picked and "Not for me"). The opt-in stays off until Michael changes the words or OKs a server
    change. This page already describes what really happens.
