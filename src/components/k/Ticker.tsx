/** The Market's ticker (Design K): one line of Space Mono in amber, scrolling slowly (~18 s a loop). With reduced
 *  motion it stands still and can be scrolled by hand. The second copy (for the seamless loop) is hidden from screen readers. */
export function Ticker({ items, label = "Biggest moves today" }: { items: { name: string; price: string; change: number }[]; label?: string }) {
  if (!items.length) return null;
  const line = (hidden: boolean) => (
    <span className="k-ticker-copy" aria-hidden={hidden || undefined}>
      {items.map((t) => (
        <span key={t.name} className="k-ticker-item">
          {t.name.toUpperCase()} {t.price} {t.change >= 0 ? "▲" : "▼"}{Math.abs(t.change).toFixed(1)}%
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
