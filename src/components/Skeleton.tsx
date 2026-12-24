import type { CSSProperties, ReactNode } from "react";

// Skeletons (Enzula Design Standard §5.1 #5, design batch 1, 24 Dec): while a list or card loads, grey blocks in the
// exact final layout, which crossfade into the real content (the `.content-in` fade, a motion token) with no jump.
// The pour stays the full-screen loader only (Welcome, the two-step check, opening a practice account).
// Screen readers hear one "Loading…" line; the blocks themselves are hidden from them.

/** One grey block */
export function Bone({ w = "100%", h = 12, round = false, style }: { w?: number | string; h?: number; round?: boolean; style?: CSSProperties }) {
  return <span className={`bone${round ? " round" : ""}`} style={{ width: w, height: h, ...style }} />;
}

/** The wrapper: one status line for screen readers, the blocks for everyone else */
export function Skeleton({ label = "Loading…", children, className = "" }: { label?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`skeleton ${className}`} role="status" aria-live="polite" aria-busy="true" data-testid="skeleton">
      <span className="visually-hidden">{label}</span>
      <div aria-hidden="true" className="stack skeleton-body">{children}</div>
    </div>
  );
}

/** Rows like PubRow and the other lists: a badge, two lines, a price on the right */
export function SkeletonRows({ rows = 4, label, card = true, badge = true, right = true }: {
  rows?: number; label?: string; card?: boolean; badge?: boolean; right?: boolean;
}) {
  const list = (
    <ul className="rows">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i}>
          <span className="row">
            {badge && <Bone w={40} h={40} style={{ borderRadius: 10, flex: "none" }} />}
            <span className="grow stack-tight" style={{ justifyItems: "stretch" }}>
              <Bone w={`${70 - (i % 3) * 12}%`} h={14} />
              <Bone w={`${45 + (i % 2) * 15}%`} h={11} />
            </span>
            {right && <Bone w={52} h={18} style={{ flex: "none" }} />}
          </span>
        </li>
      ))}
    </ul>
  );
  return <Skeleton label={label}>{card ? <div className="card">{list}</div> : list}</Skeleton>;
}

/** A card: a heading and a few lines of text */
export function SkeletonCard({ lines = 3, heading = true, label, cards = 1 }: { lines?: number; heading?: boolean; label?: string; cards?: number }) {
  return (
    <Skeleton label={label}>
      {Array.from({ length: cards }, (_, c) => (
        <div className="card stack-s" key={c}>
          {heading && <Bone w="45%" h={20} />}
          {Array.from({ length: lines }, (_, i) => <Bone key={i} w={i === lines - 1 ? "60%" : "100%"} h={12} />)}
        </div>
      ))}
    </Skeleton>
  );
}

/** A chart's box, the same height as the chart */
export function SkeletonChart({ height = 180, label }: { height?: number; label?: string }) {
  return (
    <Skeleton label={label} className="skeleton-chart">
      <Bone h={height} style={{ borderRadius: 12 }} />
    </Skeleton>
  );
}

/** A whole page's body: the title block, a row of chips, then cards (the pub page and the like) */
export function SkeletonPage({ label, cards = 2 }: { label?: string; cards?: number }) {
  return (
    <Skeleton label={label}>
      <div className="stack-s"><Bone w="65%" h={28} /><Bone w="40%" h={12} /></div>
      <div className="skeleton-chips"><Bone w={84} h={32} round /><Bone w={96} h={32} round /><Bone w={72} h={32} round /></div>
      {Array.from({ length: cards }, (_, i) => (
        <div className="card stack-s" key={i}>
          <Bone w="40%" h={18} />
          <Bone h={12} /><Bone h={12} /><Bone w="55%" h={12} />
        </div>
      ))}
    </Skeleton>
  );
}

/** The content that replaces a skeleton fades in (a motion token; instant with Reduce Motion) */
export function Loaded({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`content-in ${className}`}>{children}</div>;
}
