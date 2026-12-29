import { Link } from "react-router";
import { BackIcon } from "./Icons";
import { useGlide } from "../lib/glide";

/** A page title like the app's navigation bar, with an optional back link */
export function PageHeader({ title, back, backLabel = "Back", action, display, onBack, backTransition }: { title: string; back?: string; backLabel?: string; action?: React.ReactNode;
  /** What to show in place of the plain title (Design K's split-flap name); the heading's name stays `title` */ display?: React.ReactNode;
  /** The pub page: Back shrinks the page into the card it came from (a view transition) */ onBack?: () => void; backTransition?: boolean }) {
  return (
    <header className="pagehead">
      {back && <Link to={back} className="back" viewTransition={backTransition} onClick={onBack}><BackIcon />{backLabel}</Link>}
      {action ? <div className="row-between"><h1>{display ?? title}</h1>{action}</div> : <h1>{display ?? title}</h1>}
    </header>
  );
}

/** A titled card like the app's */
export function Card({ title, subtitle, children, className = "", boxRef, label }: {
  title?: string; subtitle?: string; children: React.ReactNode; className?: string; boxRef?: React.Ref<HTMLElement>; label?: string;
}) {
  return (
    <section className={`card ${className}`} ref={boxRef} aria-label={label}>
      {title && <h2>{title}</h2>}
      {subtitle && <p className="muted small">{subtitle}</p>}
      {children}
    </section>
  );
}

/** Segmented control (like the app's pickers) */
export function Segmented<T extends string | number | boolean>({ options, value, onChange, label }: {
  options: { label: string; value: T }[]; value: T; onChange: (v: T) => void; label: string;
}) {
  const glide = useGlide<HTMLDivElement>();
  return (
    <div ref={glide} className="segmented glide" role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" className={o.value === value ? "on" : ""} aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

/** "3 min ago" */
export function Ago({ iso }: { iso: string }) {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  const text = seconds < 60 ? "just now" : seconds < 3600 ? `${Math.floor(seconds / 60)} min ago`
    : seconds < 86400 ? `${Math.floor(seconds / 3600)} hr ago` : `${Math.floor(seconds / 86400)} days ago`;
  return <time dateTime={iso} title={new Date(iso).toLocaleString("en-GB")}>{text}</time>;
}
