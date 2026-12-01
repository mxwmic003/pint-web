import { SENTRY_DSN } from "../config";

// Error reports, like the app's Monitoring.swift: nothing personal is sent (no user, no IP, no replays, no request
// bodies), and normal outcomes (offline, rule messages from the server) aren't reported.
// Sentry is only downloaded when a DSN is set, so the page stays small.
type SentryModule = typeof import("@sentry/react");
let sentry: Promise<SentryModule> | null = null;

export function startMonitoring(): void {
  if (!SENTRY_DSN) return;
  sentry = import("@sentry/react").then((Sentry) => {
    Sentry.init({
      dsn: SENTRY_DSN,
      sendDefaultPii: false,
      defaultIntegrations: false,
      integrations: [Sentry.globalHandlersIntegration(), Sentry.dedupeIntegration(), Sentry.linkedErrorsIntegration()],
      tracesSampleRate: 0,
      beforeSend(event) {
        delete event.user;
        if (event.request) {
          delete event.request.cookies;
          delete event.request.data;
          delete event.request.headers;
          if (event.request.url) event.request.url = withoutIds(event.request.url.split("?")[0]);
        }
        return event;
      },
    });
    return Sentry;
  });
}

/** "#/wallet/3f2a…" -> "#/wallet/:id" (a pint's or a pub's id isn't needed to fix a bug) */
export const withoutIds = (url: string) =>
  url.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ":id").replace(/\/\d+(?=\/|$)/g, "/:id");

export function report(error: unknown, area: string): void {
  if (!sentry || !navigator.onLine) return;
  void sentry.then((Sentry) => Sentry.captureException(error, { tags: { area } }));
}

/** Takes out anything that looks like an email address or phone number */
export function scrub(text: string): string {
  return text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[email removed]")
    .replace(/\+?\d[\d\s().-]{7,}\d/g, "[number removed]");
}

export const canSendFeedback = () => Boolean(SENTRY_DSN);

/** "Report a bug": only the message and the page it came from. No name, email or account id. */
export async function sendFeedback(message: string): Promise<void> {
  if (!sentry) throw new Error("Bug reports aren't switched on");
  const Sentry = await sentry;
  Sentry.captureFeedback({ message: scrub(message).slice(0, 2000) }, { captureContext: { tags: { page: withoutIds(location.hash.split("?")[0]) || "#/" } } });
}
