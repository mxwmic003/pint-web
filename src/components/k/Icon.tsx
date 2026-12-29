import type { ReactNode } from "react";

// Pint Trader's drawn icons (design batch 1, item 2; Enzula Design Standard §3): one consistent line set in place of
// emoji, drawn for Design K on a 24 px grid with round caps and joins, in the text colour. The stroke follows the
// weight of the label next to it (2 by default, 2.5 beside bold text: see .icon in styles.css), so icon and text
// match. Not Lucide. The pint itself is Design K's filling-pint glass (PintGlass), the same drawing as the loader.

const P: Record<string, ReactNode> = {
  // the app's own things
  pint: <><path d="M6 4h12l-1.4 15.2a1.8 1.8 0 0 1-1.8 1.6H9.2a1.8 1.8 0 0 1-1.8-1.6z" /><path d="M6.4 8.5c1.9 1 3.7-1 5.6 0s3.7 1 5.6 0" /></>,
  cheers: <><path d="M3.5 5h6.5l-.9 9.2a1.5 1.5 0 0 1-1.5 1.3H6a1.5 1.5 0 0 1-1.5-1.3z" transform="rotate(-12 7 10)" /><path d="M14 5h6.5l-.9 9.2a1.5 1.5 0 0 1-1.5 1.3h-1.6a1.5 1.5 0 0 1-1.5-1.3z" transform="rotate(12 17 10)" /><path d="M12 2v2M9.5 2.8l.8 1.6M14.5 2.8l-.8 1.6M8 21h8" /></>,
  medal: <><path d="M8 3l2.5 6M16 3l-2.5 6" /><circle cx="12" cy="15" r="6" /><path d="M12 12.2l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2L9.1 14.3l2-.3z" /></>,
  crown: <><path d="M3.5 8l4.2 3.6L12 5l4.3 6.6L20.5 8l-1.7 10H5.2z" /><path d="M5.5 21h13" /></>,
  ball: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5l3.6 2.6-1.4 4.2H9.8l-1.4-4.2z" /><path d="M12 3v4.5M15.6 10.1l4.9-1.6M14.2 14.3l3 4M9.8 14.3l-3 4M8.4 10.1l-4.9-1.6" /></>,
  rugby: <><ellipse cx="12" cy="12" rx="9.5" ry="5.5" transform="rotate(-35 12 12)" /><path d="M9 15l6-6M10.5 10.5l1.5 1.5M12 9l1.5 1.5M9 12l1.5 1.5" /></>,
  tennis: <><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6a9 9 0 0 1 0 12.8M18.4 5.6a9 9 0 0 0 0 12.8" /></>,
  flag: <><path d="M5 21V4M5 4h13l-2 4 2 4H5" /><path d="M9 4v8M13 4v8M5 8h13" /></>,
  glove: <><path d="M7 20v-3.5c-1.6-.9-2.5-2.6-2.5-4.5V8a4 4 0 0 1 4-4h5a4.5 4.5 0 0 1 4.5 4.5V13a3.5 3.5 0 0 1-2 3.2V20z" /><path d="M7 20h9M13 8.5h-4" /></>,
  stadium: <><ellipse cx="12" cy="9" rx="9" ry="3.5" /><path d="M3 9v6c0 1.9 4 3.5 9 3.5s9-1.6 9-3.5V9M8 12.2v6M16 12.2v6" /></>,
  cricket: <><path d="M4 20l9.5-9.5M11.5 8.5l4-4 4 4-4 4" /><circle cx="6.5" cy="6.5" r="2" /></>,
  // pub features (stand-ins for the app's SF Symbols)
  tree: <><path d="M12 21v-6" /><path d="M12 3c-3 0-5.5 2.4-5.5 5.4 0 .6.1 1.1.3 1.6A3.6 3.6 0 0 0 7.5 17h9a3.6 3.6 0 0 0 .7-7c.2-.5.3-1 .3-1.6C17.5 5.4 15 3 12 3z" /></>,
  chair: <><path d="M7 3v9h10V3M7 12v9M17 12v9M7 16h10" /></>,
  building: <><path d="M4 21V9l6-3v15M10 21V4l10 3v14M2 21h20M13.5 9h3M13.5 13h3M13.5 17h3" /></>,
  wave: <><path d="M2.5 9c2.4-2 4.8 2 7.2 0s4.7-2 7.1 0 3.4 1.2 4.7 0M2.5 15c2.4-2 4.8 2 7.2 0s4.7-2 7.1 0 3.4 1.2 4.7 0" /></>,
  smoke: <><path d="M3 17h13v3H3zM18.5 17v3M21 17v3M18.5 14c0-2 2.5-2 2.5-4s-1.5-2.5-1.5-4" /></>,
  flame: <><path d="M12 21c-3.9 0-6.5-2.6-6.5-6 0-4.2 4-6.4 4.5-11 3 2 5 4.4 5 7 .8-.6 1.4-1.6 1.6-2.6 1.2 1.5 1.9 3.2 1.9 5.1 0 4.2-2.6 7.5-6.5 7.5z" /></>,
  plate: <><circle cx="12" cy="12" r="6.5" /><path d="M2.5 4v5a2 2 0 0 0 2 2M4.5 4v16M21.5 4c-1.5 0-2.5 2-2.5 5s1 3 2.5 3v8" /></>,
  roast: <><path d="M3 15h18M4.5 15a7.5 6 0 0 1 15 0M12 6V4M10.5 4h3M3 18.5h18" /></>,
  cocktail: <><path d="M4 4h16l-8 9zM12 13v7M8 20h8M15.5 4l3-2" /></>,
  drop: <><path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z" /></>,
  paw: <><circle cx="6.5" cy="10" r="1.8" /><circle cx="10" cy="5.8" r="1.8" /><circle cx="14" cy="5.8" r="1.8" /><circle cx="17.5" cy="10" r="1.8" /><path d="M12 11.5c-3 0-5.5 3.7-5.5 6 0 1.8 1.6 2.5 3 2 1.2-.4 1.6-.7 2.5-.7s1.3.3 2.5.7c1.4.5 3-.2 3-2 0-2.3-2.5-6-5.5-6z" /></>,
  family: <><circle cx="8" cy="5.5" r="2.3" /><circle cx="16.5" cy="8.5" r="1.8" /><path d="M4.5 21v-6.5a3.5 3.5 0 0 1 7 0V21M13.5 21v-4a3 3 0 0 1 6 0v4" /></>,
  access: <><circle cx="12" cy="4" r="1.8" /><path d="M12 7v6h5l2 6M8 10.5a6 6 0 1 0 8.5 8" /></>,
  toilet: <><path d="M6 3h5v8H6zM4 11h15a6.5 6.5 0 0 1-6.5 6.5H10L9 21M13 17.5l1 3.5" /></>,
  sparkle: <><path d="M5 19c2-1 3-3 3-6 0 3 1 5 3 6-2 1-3 3-3 6M15 3l1.2 3.3L19.5 7.5l-3.3 1.2L15 12l-1.2-3.3-3.3-1.2 3.3-1.2z" transform="translate(0 -3)" /></>,
  pool: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3.5" /><path d="M12 10.5v3" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  question: <><circle cx="12" cy="12" r="9" /><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .9-1 1.6v.6M12 17h.01" /></>,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" /></>,
  note: <><path d="M9 18V5l11-2v13" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></>,
  dice: <><rect x="3.5" y="3.5" width="17" height="17" rx="3" /><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  moon: <><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  wifi: <><path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01" /></>,
  hush: <><circle cx="12" cy="12" r="9" /><path d="M9 15.5h6M9 9.5h.01M15 9.5h.01" /></>,
  logs: <><path d="M3 15l18-5M3 10l18 5M8 21c0-2 1.5-3.5 4-6 2.5 2.5 4 4 4 6" /></>,
  columns: <><path d="M3 9.5L12 4l9 5.5zM5 20h14M3 21.5h18M6.5 11v7M10 11v7M14 11v7M17.5 11v7" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></>,
  star: <><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" /></>,
  check: <><circle cx="12" cy="12" r="9" /><path d="M8 12.3l2.7 2.7L16 9.5" /></>,
  dot: <circle cx="12" cy="12" r="2.5" />,
  list: <><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></>,
  map: <><path d="M9 4L3.5 6.3v13.7L9 17.7l6 2.3 5.5-2.3V4L15 6.3z" /><path d="M9 4v13.7M15 6.3V20" /></>,
};

export type IconName = keyof typeof P;
export const ICON_NAMES = Object.keys(P) as IconName[];

/** One line icon, sized to the text (1.15em) in the text's colour. Decorative unless given a label. */
export function Icon({ name, label, className = "" }: { name: IconName | string; label?: string; className?: string }) {
  const paths = P[name] ?? P.dot;
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} data-icon={name}>
      {paths}
    </svg>
  );
}

/** Design K's filling-pint glass, full and still: the centre button and the pint badge (the loader's drawing) */
/** The K glass (K_DESIGN §3, the app's paths). `pour`: the beer fills once when it appears (the app's FillingPintIcon
 *  on the nav's centre button); a full glass at once with Reduce Motion. */
export function PintGlass({ size = 40, outline = "currentColor", label, pour = false }: { size?: number; outline?: string; label?: string; pour?: boolean }) {
  return (
    <svg width={size} height={Math.round(size * 140 / 104)} viewBox="0 0 104 140" className={`k-glass${pour ? " k-glass-pour" : ""}`} role={label ? "img" : undefined}
      aria-label={label} aria-hidden={label ? undefined : true}>
      <defs><clipPath id={`kg${size}`}><path d="M10 14 L94 14 L86 128 Q85 134 78 134 L26 134 Q19 134 18 128 Z" /></clipPath></defs>
      <g clipPath={`url(#kg${size})`}>
        <rect className="k-glass-beer" x="0" y="34" width="104" height="104" fill="#FFB81C" />
        <circle cx="36" cy="112" r="3" fill="#FFE7A8" /><circle cx="56" cy="96" r="2.5" fill="#FFE7A8" /><circle cx="72" cy="118" r="3" fill="#FFE7A8" />
        <path d="M0 14 H104 V38 Q90 46 78 38 Q64 30 52 38 Q40 46 26 38 Q12 30 0 38 Z" fill="#FFFFFF" />
      </g>
      <path d="M10 14 L94 14 L86 128 Q85 134 78 134 L26 134 Q19 134 18 128 Z" fill="none" stroke={outline} strokeWidth="6" strokeLinejoin="round" />
    </svg>
  );
}
