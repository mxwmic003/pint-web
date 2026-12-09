import { useEvery } from "./FlapText";
/** The filling pint (Design K): the only loading indicator, the Welcome hero and the small logo. White outline on
 *  glass, amber on the board; a full, still pint with reduced motion (the CSS does that). */
/** The filling pint. `once`: pours once and stays full (the Welcome hero, the Home logo); otherwise it loops (the loader).
 *  `repeatMs`: with `once`, pours again every so often while on screen (Home and Welcome: 20 s, 9 Dec). */
export function Pint({ size = 62, still = false, once = false, outline = "currentColor", label, repeatMs }: { size?: number; still?: boolean; once?: boolean; outline?: string; label?: string; repeatMs?: number }) {
  const id = `kp${size}${still ? "s" : ""}`;
  const round = useEvery(once ? repeatMs : undefined);   // a new key replays the pour
  return (
    <svg width={size} height={Math.round(size * 140 / 104)} viewBox="0 0 104 140" className={still ? "k-pint-still" : once ? "k-pint k-pint-once" : "k-pint"}
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs><clipPath id={id}><path d="M10 14 L94 14 L86 128 Q85 134 78 134 L26 134 Q19 134 18 128 Z" /></clipPath></defs>
      <g key={round} clipPath={`url(#${id})`}>
        <rect className="k-beer" x="0" y="34" width="104" height="104" fill="#FFB81C" />
        <circle className="k-pb" cx="36" cy="124" r="3" fill="#FFE7A8" />
        <circle className="k-pb" style={{ animationDelay: ".45s" }} cx="56" cy="128" r="2.5" fill="#FFE7A8" />
        <circle className="k-pb" style={{ animationDelay: ".9s" }} cx="72" cy="122" r="3" fill="#FFE7A8" />
        <path className="k-foam" d="M0 14 H104 V38 Q90 46 78 38 Q64 30 52 38 Q40 46 26 38 Q12 30 0 38 Z" fill="#FFFFFF" />
      </g>
      <path d="M10 14 L94 14 L86 128 Q85 134 78 134 L26 134 Q19 134 18 128 Z" fill="none" stroke={outline} strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}

export function PourLoader({ label = "Pouring…" }: { label?: string }) {
  return (
    <div className="k-pour" role="status" aria-live="polite">
      <Pint size={52} />
      <span className="k-pour-label">{label}</span>
    </div>
  );
}
