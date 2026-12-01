import { useState } from "react";
import { reportLeaderboardName, serverMessage } from "../lib/sim";

/** A small "Report" button for a name someone chose to show (never your own). 3 reports take a name off for good. */
export function ReportName({ name, onResult }: { name: string; onResult: (message: string) => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button className="link small muted-link" onClick={() => setAsking(true)} aria-label={`Report the name ${name}`}>Report</button>;
  return (
    <span className="confirm-inline">
      <button className="link small danger-text" onClick={async () => {
        setAsking(false);
        try {
          onResult((await reportLeaderboardName(name))
            ? "Thanks, we'll take a look. 3 reports take a name off the leaderboard."
            : "That name isn't on the leaderboard any more.");
        } catch (e) { onResult(serverMessage(e)); }
      }}>Report name</button>
      <button className="link small" onClick={() => setAsking(false)}>Cancel</button>
    </span>
  );
}
