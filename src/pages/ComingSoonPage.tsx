import { Link } from "react-router";
import { PageHeader } from "../components/PageHeader";

const PLANS: Record<string, { title: string; lead: string; items: string[] }> = {
  prices: {
    title: "Prices",
    lead: "Real pint prices at London pubs, cheapest first.",
    items: ["Pubs near you, sorted by price or distance", "Search pubs by name, area or postcode", "Deals and live prices",
      "Pub pages with the full menu, What's here, ratings and opening hours", "Filters: beer gardens, sport, dog-friendly and more"],
  },
  map: {
    title: "Map",
    lead: "Every London pub on a map, with prices on the pins.",
    items: ["Price pins that group into bubbles when zoomed out", "The same filters as Prices", "\"Sun's out\": pubs with outdoor seating",
      "Best rated drinks by area", "Find me (your location stays in your browser)"],
  },
};

export function ComingSoonPage({ tab }: { tab: "prices" | "map" }) {
  const plan = PLANS[tab];
  return (
    <div className="stack">
      <PageHeader title={plan.title} />
      <section className="hero">
        <div className="label">COMING SOON ON THE WEB</div>
        <h2 className="hero-title">{plan.lead}</h2>
        <p className="hero-muted">It's already in the Pint Trader iPhone app, and it's next on the list for the web.</p>
      </section>
      <section className="card">
        <h2>What's planned</h2>
        <ul className="ticks">{plan.items.map((i) => <li key={i}>{i}</li>)}</ul>
      </section>
      <p className="muted small note">Meanwhile, try the <Link to="/market">practice market</Link>.</p>
    </div>
  );
}
