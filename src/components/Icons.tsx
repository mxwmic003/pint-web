// Simple line icons drawn to match the app's tab icons (SF Symbols aren't allowed on the web)
const common = { width: 26, height: 26, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7,
  strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };

export const PricesIcon = () => (
  <svg {...common}><circle cx="12" cy="12" r="9.2" /><path d="M14.6 8.4a2.6 2.6 0 0 0-4.6 1.7v5.6M8.6 12.6h4.6M8.4 15.8h7.2" /></svg>
);
export const HomeIcon = () => (
  <svg {...common}><path d="M3.5 11 12 4l8.5 7" /><path d="M5.8 9.4V20h4.4v-5.6h3.6V20h4.4V9.4" /></svg>
);
export const MarketIcon = () => (
  <svg {...common}><path d="M3.5 3.5v17h17" /><path d="M6.5 16l4-4.5 3 2.5 5.5-6.5" /><path d="M15.5 7.5h3.5V11" /></svg>
);
export const MapIcon = () => (
  <svg {...common}><path d="M3.5 6.2 9 4l6 2.2L20.5 4v13.8L15 20l-6-2.2-5.5 2.2z" /><path d="M9 4v13.8M15 6.2V20" /></svg>
);
export const WalletIcon = () => (
  <svg {...common}><rect x="3.2" y="5.5" width="17.6" height="13.5" rx="2.6" /><path d="M3.2 9.5h17.6M15.5 14.2h2.3" /></svg>
);
export const AccountIcon = () => (
  <svg {...common}><circle cx="12" cy="12" r="9.2" /><circle cx="12" cy="10" r="3.2" /><path d="M6.2 18.4a6.6 6.6 0 0 1 11.6 0" /></svg>
);
export const BackIcon = () => (
  <svg {...common} width={20} height={20}><path d="M15 5l-7 7 7 7" /></svg>
);
