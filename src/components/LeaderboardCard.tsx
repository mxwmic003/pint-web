import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchLeaderboard } from "../lib/sim";
import { gbp } from "../lib/format";
import { Card } from "./PageHeader";
import { ReportName } from "./ReportName";

export function LeaderboardCard() {
  const { data: rows = [] } = useQuery({ queryKey: ["leaderboard"], queryFn: fetchLeaderboard, refetchInterval: 30_000 });
  const [message, setMessage] = useState<string | null>(null);
  if (!rows.length) return null;
  return (
    <Card title="Leaderboard" subtitle="Everyone started with £100 of Pint Credits">
      <ol className="board">
        {rows.map((r, i) => (
          <li key={i} className={r.is_me ? "me" : ""}>
            <span className="place mono accent">{i + 1}</span>
            <span className="who">{r.display_name}{r.is_me ? " (you)" : ""}</span>
            {!r.is_me && r.display_name !== "Anonymous trader" && <ReportName name={r.display_name} onResult={setMessage} />}
            <span className="mono">{gbp(r.total)}</span>
          </li>
        ))}
      </ol>
      {message && <p className="muted small">{message}</p>}
    </Card>
  );
}
