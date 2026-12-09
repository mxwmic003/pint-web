import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { fetchMyPints, isUsable } from "../lib/wallet";

/** "You have N pints here": on the pub page and after checking in, when your Wallet holds pints for this pub.
 *  K (k-reference-2 KPub): "In your Wallet" above it, and a white "Use at the bar" button on the right. */
export function PintsHere({ pubId }: { pubId: number }) {
  const { session } = useAuth();
  const pints = useQuery({ queryKey: ["wallet", session?.user.id], queryFn: fetchMyPints, enabled: !!session });
  const here = (pints.data ?? []).filter((v) => v.pub_id === pubId && isUsable(v));
  const n = here.reduce((s, v) => s + v.quantity, 0);
  if (!n) return null;
  return (
    <Link to={here.length === 1 ? `/wallet/${here[0].id}` : "/wallet"} className="pints-here k-wallet-here" data-testid="pints-here">
      <span className="k-wh-text"><span className="k-wh-label">In your Wallet</span>
        <span className="k-wh-main">You have {n} {n === 1 ? "pint" : "pints"} here</span></span>
      <span className="k-wh-button">Use at the bar</span>
    </Link>
  );
}
