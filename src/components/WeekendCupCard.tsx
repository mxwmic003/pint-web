import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchWeekendCup, type WeekendCup } from "../lib/sim";
import { percentText } from "../lib/format";
import { ReportName } from "./ReportName";
import { useCity } from "../lib/city";
import { Icon } from "./k/Icon";

// The weekend cup: Friday 6pm to Sunday 11:59pm London time, ranked by % gain among people who trade that weekend.
// A badge for the top 3, no prizes. The server works it all out; this only shows it.
const london = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", ...o });
const dayAndTime = (iso: string) => {
  const d = new Date(iso);
  const time = london({ hour: "numeric", minute: "2-digit", hour12: true }).format(d).replace(" ", "").replace(":00", "");
  return `${london({ weekday: "long", day: "numeric", month: "short" }).format(d)}, ${time}`;
};
const shortDay = (iso: string) => london({ day: "numeric", month: "short" }).format(new Date(iso));

/** "1st", "2nd", "3rd", "4th"... (the same as the app) */
export function placeText(place: number): string {
  const tens = place % 100;
  if (tens >= 11 && tens <= 13) return `${place}th`;
  switch (place % 10) {
    case 1: return `${place}st`;
    case 2: return `${place}nd`;
    case 3: return `${place}rd`;
    default: return `${place}th`;
  }
}

function subtitle(cup: WeekendCup | undefined): string {
  if (!cup) return "Friday 6pm to Sunday 11:59pm, London time";
  switch (cup.status) {
    case "live": return "Live now, until Sunday 11:59pm. Ranked by % gain since Friday 6pm, among traders who trade this weekend.";
    case "finishing": return "Just finished: the final places are saved on the hour.";
    case "finished": return `Last weekend's result. The next cup starts ${dayAndTime(cup.next_starts_at)}.`;
    default: return `The next cup starts ${dayAndTime(cup.next_starts_at)}. Make a practice trade over the weekend to enter.`;
  }
}

export function WeekendCupCard() {
  const { city } = useCity();
  const { data: cup } = useQuery({ queryKey: ["weekend_cup", city.id], queryFn: () => fetchWeekendCup(city, 20), refetchInterval: 60_000 });
  const [message, setMessage] = useState<string | null>(null);
  return (
    <section className="card">
      <div className="row-between">
        <h2>🏆 Weekend cup</h2>
        {cup?.status === "live" && <span className="tag">LIVE</span>}
      </div>
      <p className="muted small">{subtitle(cup)}</p>
      {cup && cup.rows.length === 0 && cup.status !== "upcoming" && <p className="muted">Nobody has traded yet this weekend.</p>}
      {cup && cup.rows.length > 0 && (
        <ol className="board">
          {cup.rows.map((r, i) => (
            <li key={i} className={r.is_me ? "me" : ""}>
              <span className="place mono accent">{placeText(r.place)}</span>
              <span className={`who ${r.named || r.is_me ? "" : "muted"}`}>{r.is_me ? (r.named ? `${r.name} (you)` : "You") : r.name}</span>
              {r.named && !r.is_me && <ReportName name={r.name} onResult={setMessage} />}
              <span className={`mono strong ${r.gain_pct >= 0 ? "down" : "up"}`}>{percentText(r.gain_pct)}</span>
            </li>
          ))}
        </ol>
      )}
      {cup && cup.my_badges.length > 0 && (
        <p className="accent strong small"><Icon name="medal" /> Your badges: {cup.my_badges.slice(0, 5).map((b) => `${placeText(b.place)} (${shortDay(b.week)})`).join(", ")}</p>
      )}
      {message && <p className="muted small">{message}</p>}
      <p className="muted tiny">Practice only: a badge for the top 3, no prizes. Pint Credits aren't money.</p>
    </section>
  );
}
