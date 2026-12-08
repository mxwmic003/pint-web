import { lazy, Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { fetchIsAdmin } from "../lib/qc";
import { PageHeader } from "../components/PageHeader";

// #/admin, linked from nowhere on the public site. This small gate asks the server "am I an admin?" first; only then is
// the QC hub's code downloaded (code-split), so drinkers never load it. Every function behind it still refuses
// anyone who isn't an admin (25a, 36a).
const AdminHub = lazy(() => import("./AdminPage"));

export function AdminGate() {
  const { session, ready } = useAuth();
  const admin = useQuery({ queryKey: ["is_admin", session?.user.id], queryFn: fetchIsAdmin, enabled: !!session });
  if (!ready || (session && admin.isPending)) return <PageHeader title="Data QC" />;
  if (!session || !admin.data) {
    return (
      <div className="stack">
        <PageHeader title="Data QC" />
        <section className="card empty"><h2>Admins only</h2><p className="muted">This page is for the Pint Trader team.</p></section>
      </div>
    );
  }
  return <Suspense fallback={<PageHeader title="Data QC" />}><AdminHub /></Suspense>;
}
