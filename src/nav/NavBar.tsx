import { useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router";
import { useAuth } from "../lib/auth";
import { KExploreIcon, KMarketIcon } from "../components/k/KIcons";
import { lightsDim } from "../components/Layout";
import { ForYouCards } from "../pages/HomePage";
import { PintSheet } from "./PintSheet";
import "./nav.css";

// The new navigation (NAV_PROTO.md, phase 1, PARITY GAP 16): Explore (opens on the map) · a big centre 🍺 ("I'm here")
// · Market. Me opens from your picture at the top right; the Wallet is inside Me, with "Your pints" on Market.

export function NavTabBar() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const explore = ["/explore", "/map", "/prices", "/home"].some((a) => pathname.startsWith(a));
  return (
    <>
      <nav className="tabbar nav-tabbar" aria-label="Main">
        <NavLink to="/map" {...lightsDim(pathname, "/map")} className={explore ? "tab on" : "tab"}><KExploreIcon /><span>Explore</span></NavLink>
        <button type="button" className="nav-pint" aria-label="I'm here: rate a pint or report a price" data-testid="nav-pint" onClick={() => setOpen(true)}>
          <span aria-hidden="true">🍺</span>
        </button>
        <NavLink to="/market" {...lightsDim(pathname, "/market")} className={({ isActive }) => (isActive ? "tab on" : "tab")}><KMarketIcon /><span>Market</span></NavLink>
      </nav>
      {open && <PintSheet onClose={() => setOpen(false)} />}
    </>
  );
}

/** Your picture, top right on every screen: opens Me (signed out: 👤, which opens sign-in) */
export function MeAvatar() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const name = (session?.user.user_metadata?.display_name as string | undefined) || session?.user.email?.split("@")[0] || "";
  const initials = name.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "👤";
  const on = pathname.startsWith("/account") || pathname.startsWith("/wallet") || pathname.startsWith("/friends");
  return (
    <div className="nav-top">
      <button type="button" className={`nav-me${on ? " on" : ""}`} aria-label="Me" data-testid="nav-me" onClick={() => navigate("/account")}>{initials}</button>
    </div>
  );
}

/** Home's "For you" cards in a pull-up sheet over the map: a peek at the bottom, tap or drag the handle to open */
export function ForYouSheet() {
  const [up, setUp] = useState(false);
  const startY = useRef<number | null>(null);
  const swiped = useRef(false);
  return (
    <section className={`nav-foryou${up ? " nav-open" : ""}`} aria-label="For you">
      <button type="button" className="nav-handle" aria-expanded={up} data-testid="nav-foryou-handle"
        onClick={() => { if (swiped.current) { swiped.current = false; return; } setUp(!up); }}
        onPointerDown={(e) => { startY.current = e.clientY; swiped.current = false; }}
        onPointerUp={(e) => {
          const y0 = startY.current; startY.current = null;
          if (y0 != null && Math.abs(e.clientY - y0) > 30) { swiped.current = true; setUp(e.clientY < y0); }
        }}>
        <span className="nav-grip" aria-hidden="true" /><span className="strong">For you</span>
        <span className="muted small">{up ? "Swipe down for the map" : "Swipe up"}</span>
      </button>
      {up && <div className="nav-foryou-body stack"><ForYouCards /></div>}
    </section>
  );
}
