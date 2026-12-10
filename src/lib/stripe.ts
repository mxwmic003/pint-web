// Stripe's own script, loaded from Stripe's address only when someone opens a Buy screen (Stripe requires js.stripe.com;
// it's never bundled, and no other page loads it). The publishable key comes from create-payment, as for the app.
// Card details go from the drinker straight to Stripe's form, inside Stripe's own frame: this site never sees them.

export interface StripeElement { mount(el: HTMLElement): void; destroy(): void; on(event: "ready", cb: () => void): void }
export interface StripeElements { create(type: "payment", options?: Record<string, unknown>): StripeElement; submit(): Promise<{ error?: { message?: string } }> }
export interface StripeLike {
  elements(options: { clientSecret: string; appearance?: Record<string, unknown> }): StripeElements;
  confirmPayment(options: { elements: StripeElements; redirect: "if_required"; confirmParams: { return_url: string } }):
    Promise<{ error?: { message?: string; type?: string }; paymentIntent?: { id: string; status: string } }>;
}
type StripeFactory = (key: string) => StripeLike;

export const STRIPE_JS = "https://js.stripe.com/v3/";
let loading: Promise<StripeFactory> | null = null;

function loadScript(): Promise<StripeFactory> {
  const w = window as unknown as { Stripe?: StripeFactory };
  if (w.Stripe) return Promise.resolve(w.Stripe);
  loading ??= new Promise<StripeFactory>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = STRIPE_JS;
    s.async = true;
    s.onload = () => (w.Stripe ? resolve(w.Stripe) : reject(new Error("Stripe didn't load")));
    s.onerror = () => { loading = null; reject(new Error("Couldn't reach Stripe. Check your connection and try again.")); };
    document.head.appendChild(s);
  });
  return loading;
}

/** Stripe for this publishable key (the same key gives the same Stripe) */
const byKey = new Map<string, StripeLike>();
export async function stripeFor(publishableKey: string): Promise<StripeLike> {
  if (!/^pk_(test|live)_[A-Za-z0-9]+$/.test(publishableKey)) throw new Error("Couldn't start the payment. Please try again.");
  const factory = await loadScript();
  if (!byKey.has(publishableKey)) byKey.set(publishableKey, factory(publishableKey));
  return byKey.get(publishableKey)!;
}

/** "pk_test_…" = Stripe test mode: no real money moves (the Buy screen says so, as the app does) */
export const isTestKey = (publishableKey: string) => publishableKey.startsWith("pk_test_");
