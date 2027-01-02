import { Link } from "react-router";
import { SUPPORT_EMAIL } from "../config";
import { Card, PageHeader } from "../components/PageHeader";

// Privacy policy (#/privacy; Michael, 30 Dec; Design Standard §9.1.1). Plain English, UK GDPR.
// STATUS: DRAFT, UNDER LEGAL REVIEW. Michael asked for this to be marked in the repo, NOT on the page. Points for the
// lawyer are in design/PRIVACY_REVIEW.md. Keep in step with the app's wording (CHAT_INBOX.md, 30 Dec) and with what the
// code really does: if a feature starts collecting something new, this page changes in the same commit.

export const PRIVACY_UPDATED = "2 January 2027";

/** Who sees your data on our behalf, and why (processors). Each one is used only for the job named. */
export const PROCESSORS: { name: string; what: string }[] = [
  { name: "Our own server", what: "Pint Trader's database and sign-in run on our own server in the UK. Everything in your account is stored there." },
  { name: "Stripe", what: "Takes card payments when you buy a pint. We never see or store your card number." },
  { name: "Anthropic (Claude)", what: "Answers the assistant and \"Ask in plain English\" searches, and reads menu photos. It gets the words you typed (or the photo), never your name, email or taste profile." },
  { name: "Google (Gmail)", what: "Sends our emails: confirming your address and resetting your password." },
  { name: "Sentry", what: "Error reports when something breaks on the site, so we can fix it. No ads, no tracking across sites." },
  { name: "Cloudflare Turnstile", what: "The \"are you human?\" check when you create an account, to stop fake sign-ups." },
  { name: "GitHub Pages", what: "Hosts this website's files. Like any web host, it sees your browser's address when you load the site." },
  { name: "Tailscale", what: "Carries the secure connection between this website and our server." },
  { name: "OpenFreeMap", what: "Draws the map. Your browser asks it for map pictures of the area you're looking at." },
];

export function PrivacyPage() {
  return (
    <div className="stack legal" data-testid="privacy-page">
      <PageHeader title="Privacy policy" back="/account" backLabel="Me" />
      <p className="muted small">Last updated {PRIVACY_UPDATED}.</p>

      <Card title="The short version">
        <ul className="legal-list">
          <li>We keep what you need for Pint Trader to work: your account, the pints you rate, the prices you report and your check-ins.</li>
          <li>Your location stays in your browser. We never send where you are to our server, except a rough position (about 100 metres) when you ask the assistant for pubs near you.</li>
          <li>We never sell your data and never show you ads.</li>
          <li>You can see, correct or delete your data at any time. Deleting your account deletes it.</li>
        </ul>
      </Card>

      <Card title="Who we are">
        <p>Pint Trader is run by Enzula Ltd in the United Kingdom. We decide how your data is used (the "controller" under UK data protection law). Questions or requests: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
      </Card>

      <Card title="What we collect, and why">
        <dl className="legal-dl">
          <dt>Your account</dt>
          <dd>Your email address, your password (stored scrambled, never readable), the name you choose and your settings. To sign you in and keep your things yours.</dd>
          <dt>Ratings</dt>
          <dd>The pints you rate, with the pub, the score and any notes you pick. To show you and others which pints are good, and your own history.</dd>
          <dt>Price reports</dt>
          <dd>Prices you send, with the pub and the time, and menu or receipt photos if you add them. To keep prices right for everyone. Other people see the price, not who sent it, unless you choose to show your Price Scout name.</dd>
          <dt>Check-ins and "I'm here"</dt>
          <dd>Which pub you said you were at, and when. Only you see it, unless you choose to tell your friends.</dd>
          <dt>Practice market and purchases</dt>
          <dd>Your practice trades (Pint Credits aren't money), and for real pints you buy: what, where, when and the amount, as the law requires us to keep records of sales.</dd>
          <dt>Taste profile (only if you switch it on)</dt>
          <dd>What we learn from the pints you rate (and the notes you pick) and the suggestions you mark "Not for me", to suggest pints and pubs you'll probably like. It's off until you choose it. You can see it, reset it or turn it off in Me › What we think you like.</dd>
          <dt>Technical information</dt>
          <dd>Error reports (what broke, the browser and page), and the records any server keeps of requests (such as your internet address) for security, for a short time.</dd>
        </dl>
        <p className="muted small">The legal reasons: running the service you asked for (your account, ratings, reports, purchases), your consent (the taste profile, showing your name to others), our legitimate interest in keeping Pint Trader safe and working (security records, error reports, stopping fake sign-ups) and legal duties (sales records).</p>
      </Card>

      <Card title="Stored in your browser">
        <p>Some things never leave your browser: your location, your welcome answers, your look (light or dark), your city, the picks in For you, and the pubs you look at (they only shape suggestions in this browser and aren't sent to us). We don't use advertising or tracking cookies. Signing in keeps a sign-in token in your browser so you stay signed in.</p>
      </Card>

      <Card title="Who processes it for us">
        <ul className="legal-list" data-testid="privacy-processors">
          {PROCESSORS.map((p) => <li key={p.name}><strong>{p.name}.</strong> {p.what}</li>)}
        </ul>
        <p className="muted small">Some of these companies are in the United States. Where your data goes outside the UK, it's protected by the safeguards UK law requires (such as the UK's approved contract terms or the UK–US data bridge).</p>
      </Card>

      <Card title="How long we keep it">
        <ul className="legal-list">
          <li>Your account, ratings, check-ins, friends and practice account: while your account is open. "Delete my account" deletes them at once.</li>
          <li>Your practice trades stay in the practice market's history after you leave, without your name.</li>
          <li>Prices you reported stay on the price list after you leave, without your name.</li>
          <li>Your taste profile: until you turn it off, reset it or delete your account; then it's deleted straight away (backups are cleared within 14 days).</li>
          <li>Records of real purchases: as long as tax and consumer law require (usually 6 years).</li>
          <li>Backups: encrypted, and deleted after 14 days.</li>
          <li>Questions you ask the assistant, and its answers: never stored. We count how many you asked today, for the daily limit, and delete the count after 2 days.</li>
          <li>Error reports and security records: up to 90 days.</li>
        </ul>
      </Card>

      <Card title="Your rights">
        <p>Under UK data protection law you can ask us to:</p>
        <ul className="legal-list">
          <li><strong>See</strong> the data we hold about you, and get a copy.</li>
          <li><strong>Correct</strong> anything that's wrong.</li>
          <li><strong>Delete</strong> your data. You can delete your account yourself in Me › Settings.</li>
          <li><strong>Object</strong> to how we use it, or ask us to limit it, and take back consent at any time (for example by switching the taste profile off).</li>
        </ul>
        <p>Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> and we'll answer within a month. If you're not happy with our answer, you can complain to the Information Commissioner's Office (ico.org.uk).</p>
      </Card>

      <Card title="Age">
        <p>Pint Trader is about pubs and drinks, so it's for people aged 18 and over.</p>
      </Card>

      <Card title="Changes">
        <p>If we change this policy, we'll update the date at the top, and tell you in the app if the change matters to you.</p>
        <p className="muted small"><Link to="/account/about">About and data sources</Link></p>
      </Card>
    </div>
  );
}
