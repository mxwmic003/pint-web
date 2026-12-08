/** Rising bubbles behind glass screens (Design K): decorative, hidden from screen readers, none with reduced motion
 *  (CSS) and none in the Market. */
const B = [{ l: 12, s: 8, d: 0 }, { l: 38, s: 6, d: 2.2 }, { l: 64, s: 11, d: 4.1 }, { l: 86, s: 7, d: 1.3 }];
export function Bubbles() {
  return (
    <div className="k-bubbles" aria-hidden="true">
      {B.map((b, i) => <span key={i} className="k-bubble" style={{ left: `${b.l}%`, width: b.s, height: b.s, animationDelay: `${b.d}s` }} />)}
    </div>
  );
}
