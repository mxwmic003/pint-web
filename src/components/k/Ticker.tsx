import { FlipDigits } from "./FlipDigits";

/** The Market's ticker (Design K): one line of Space Mono in amber, scrolling slowly (~18 s a loop). Prices tick over
 *  like the rows when they change, and each move is green ▲ or red ▼ (9 Dec). With reduced motion it stands still and
 *  can be scrolled by hand. The second copy (for the seamless loop) is hidden from screen readers. */
export function Ticker({ items, label = "Biggest moves today" }: { items: { name: string; price: string; change: number }[]; label?: string }) {
  if (!items.length) return null;
  const line = (hidden: boolean) => (
    <span className="k-ticker-copy" aria-hidden={hidden || undefined}>
      {items.map((t) => (
        <span key={t.name} className="k-ticker-item" data-testid={hidden ? undefined : "ticker-item"}>
          {t.name.toUpperCase()} <FlipDigits value={t.price} />{" "}
          <span className={t.change >= 0 ? "up" : "down"}>{t.change >= 0 ? "▲" : "▼"}<FlipDigits value={`${Math.abs(t.change).toFixed(1)}%`} /></span>
        </span>
      ))}
    </span>
  );
  return (
    <div className="k-ticker" role="region" aria-label={label} tabIndex={0} data-testid="k-ticker">
      <div className="k-ticker-track">{line(false)}{line(true)}</div>
    </div>
  );
}
