// Design K's tab and Ask icons (the reference screens' line icons)
const p = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.2,
  strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
export const KHomeIcon = () => <svg {...p}><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /></svg>;
export const KExploreIcon = () => <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></svg>;
export const KMarketIcon = () => <svg {...p}><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></svg>;
export const KWalletIcon = () => <svg {...p}><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18" /></svg>;
export const KMeIcon = () => <svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>;
/** The Ask bubble: a speech bubble with a question mark (no ✨ for AI: Enzula Design Standard §3, 24 Dec) */
export const KAskIcon = () => (
  <svg {...p} width={26} height={26}><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /><path d="M10.3 9.8a1.8 1.8 0 1 1 2.5 1.7c-.5.2-.8.6-.8 1.1v.4M12 15.6h.01" /></svg>
);
