// Motion tokens for code (the CSS variables in styles.css are the source; these are the same values, for the few
// animations run from JavaScript, e.g. the number odometer and the toast stack). Enzula Design Standard §5; the app's
// KMotion has the same names and values (inbox, 24 Dec).
export const MOTION = { micro: 180, standard: 280, expressive: 450, exit: 150, fade: 150 } as const;
export const EASE = { standard: "cubic-bezier(.2, .8, .2, 1)", exit: "ease-in" } as const;

/** The person asked for less motion (checked each time, so a change in the system setting applies at once) */
export const reducedMotion = (): boolean =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** How long a change takes: the token, or none with Reduce Motion (a meaningful change can use MOTION.fade instead) */
export const duration = (token: keyof typeof MOTION): number => (reducedMotion() ? 0 : MOTION[token]);
