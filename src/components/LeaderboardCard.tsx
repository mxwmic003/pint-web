import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchLeaderboard } from "../lib/sim";
import { pc } from "../lib/format";
import { Card } from "./PageHeader";
import { ReportName } from "./ReportName";
import { useCity } from "../lib/city";
import { useStartCash } from "../lib/pubHooks";

export function LeaderboardCard() {
  const start = useStartCash();
  const { city } = useCity();
  const { data: rows = [] } = useQuery({ queryKey: ["leaderboard", city.id], queryFn: () => fetchLeaderboard(city), refetchInterval: 30_000 });
  const [message, setMessage] = useState<string | null>(null);
  if (!rows.length) return null;
  return (
    <Card title="Leaderboard" subtitle={`Everyone started with ${start} Pint Credits (PC)`}>
      <ol className="board">
        {rows.map((r, i) => (
          <li key={i} className={r.is_me ? "me" : ""}>
            <span className="place mono accent">{i + 1}</span>
            <span className="who">{r.display_name}{r.is_me ? " (you)" : ""}</span>
            {!r.is_me && r.display_name !== "Anonymous trader" && <ReportName name={r.display_name} onResult={setMessage} />}
            <span className="mono">{pc(r.total)}</span>
          </li>
        ))}
      </ol>
      {message && <p className="muted small">{message}</p>}
    </Card>
  );
}
