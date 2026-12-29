import { useLayoutEffect, useRef } from "react";

// Tap pill glide (Enzula Design Standard §5.1 #4; design batch 1, 24 Dec): in a segmented control the highlight is one
// pill that slides to the tapped item (--motion-standard), instead of jumping. The chosen button is found by
// .on / aria-pressed / aria-selected / aria-checked, so every control keeps its own markup and accessibility.
// `memory`: a control that is drawn again on the next page (Explore's List | Map) starts where it was and glides on.
// With Reduce Motion the token is 0 ms, so the pill simply moves.

const CHOSEN = ':scope > :is(.on, [aria-pressed="true"], [aria-selected="true"], [aria-checked="true"], [aria-expanded="true"])';
const last = new Map<string, { x: number; w: number }>();

export function useGlide<T extends HTMLElement>(memory?: string) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const place = (animate: boolean) => {
      const on = box.querySelector<HTMLElement>(CHOSEN);
      if (!on) { box.classList.remove("glide-ready"); return; }
      const x = on.offsetLeft, w = on.offsetWidth;
      if (!animate) box.classList.add("glide-still");
      box.style.setProperty("--pill-x", `${x}px`);
      box.style.setProperty("--pill-y", `${on.offsetTop}px`);
      box.style.setProperty("--pill-w", `${w}px`);
      box.style.setProperty("--pill-h", `${on.offsetHeight}px`);
      box.classList.add("glide-ready");
      if (!animate) { void box.offsetWidth; box.classList.remove("glide-still"); }
      if (memory) last.set(memory, { x, w });
    };
    const from = memory ? last.get(memory) : undefined;
    if (from && !box.classList.contains("glide-ready")) {     // start where the last page's pill was, then glide
      box.classList.add("glide-still", "glide-ready");
      box.style.setProperty("--pill-x", `${from.x}px`);
      box.style.setProperty("--pill-w", `${from.w}px`);
      const on = box.querySelector<HTMLElement>(CHOSEN);
      if (on) { box.style.setProperty("--pill-y", `${on.offsetTop}px`); box.style.setProperty("--pill-h", `${on.offsetHeight}px`); }
      void box.offsetWidth;
      box.classList.remove("glide-still");
      requestAnimationFrame(() => place(true));
    } else {
      place(box.classList.contains("glide-ready"));
    }
    // follow the chosen item as it changes, and the size as the text or screen changes
    // (not the box's own class: place() changes that, and watching it would loop for ever)
    const watch = new MutationObserver((records) => { if (records.some((r) => r.target !== box)) place(true); });
    watch.observe(box, { subtree: true, attributes: true, attributeFilter: ["class", "aria-pressed", "aria-selected", "aria-checked", "aria-expanded"] });
    // a new observer reports the size once at the start: skip that one (it would stop a glide that's just begun)
    let first = true;
    const resize = new ResizeObserver(() => { if (first) { first = false; return; } place(false); });
    resize.observe(box);
    return () => { watch.disconnect(); resize.disconnect(); };
  });
  return ref;
}
