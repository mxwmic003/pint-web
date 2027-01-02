import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { NEW_NAV } from "./nav/flag";
import { createHashRouter, Navigate, RouterProvider } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./lib/auth";
import { ServerGate } from "./components/BreakPage";
import { startMonitoring } from "./lib/monitoring";
import "./lib/install"; // catch the browser's one-time install prompt early
import { applyAppearance, loadAppearance } from "./lib/theme";
import { Layout } from "./components/Layout";
import { Toaster } from "./components/Toaster";
import { PreferencesPage, StartPage, WelcomePage } from "./pages/WelcomePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { LIVE_SQL } from "./config";
import "@fontsource-variable/archivo";
import "@fontsource/space-mono/400.css";
import "@fontsource/space-mono/700.css";
import "./styles.css";
import "./k.css";

startMonitoring();
applyAppearance(loadAppearance());

// Hash addresses (#/market) because GitHub Pages can only serve real files
const router = createHashRouter([
  // The welcome is full-screen, without the tab bar (the app's fullScreenCover)
  { path: "/welcome", element: <WelcomePage /> },
  {
    path: "/",
    element: <Layout />,
    children: [
      { index: true, element: <StartPage /> },
      { path: "home", ...(NEW_NAV ? { element: <Navigate to="/map" replace /> } : { lazy: () => import("./pages/HomePage").then((m) => ({ Component: m.HomePage })) }) },
      { path: "home/ask", lazy: () => import("./pages/AskPage").then((m) => ({ Component: m.AskPage })) },
      { path: "explore", ...(NEW_NAV ? { element: <Navigate to="/map" replace /> } : { lazy: () => import("./components/ExplorePill").then((m) => ({ Component: m.ExploreStart })) }) },
      { path: "prices", lazy: () => import("./pages/PricesPage").then((m) => ({ Component: m.PricesPage })) },
      { path: "prices/pub/:id", lazy: () => import("./pages/PubPage").then((m) => ({ Component: m.PubPage })) },
      ...(LIVE_SQL.claims ? [{ path: "prices/pub/:id/claim", lazy: () => import("./pages/ClaimBarPage").then((m) => ({ Component: m.ClaimBarPage })) }] : []),
      { path: "prices/report", lazy: () => import("./pages/ReportPickerPage").then((m) => ({ Component: m.ReportPickerPage })) },
      // The map library is big, so the Map loads on demand
      { path: "map", lazy: () => import("./pages/MapPage").then((m) => ({ Component: m.MapPage })) },
      { path: "market", lazy: () => import("./pages/MarketPage").then((m) => ({ Component: m.MarketPage })) },
      // Pages with charts load on demand, so the market list opens quickly
      { path: "market/drink/:name", lazy: () => import("./pages/DrinkPage").then((m) => ({ Component: m.DrinkPage })) },
      { path: "market/buy", lazy: () => import("./pages/BuyPracticePage").then((m) => ({ Component: m.BuyPracticePage })) },
      // Buying a real pint (WEB_CHECKOUT_PLAN.md): Stripe's script loads only on this screen
      { path: "buy/:pubId/:drinkId", lazy: () => import("./pages/BuyPintPage").then((m) => ({ Component: m.BuyPintPage })) },
      { path: "market/pubs", lazy: () => import("./pages/BuyAtPubPage").then((m) => ({ Component: m.BuyAtPubPage })) },
      { path: "market/pubs/:drink", lazy: () => import("./pages/BuyAtPubPage").then((m) => ({ Component: m.BuyDrinkPage })) },
      { path: "market/where/:drink", lazy: () => import("./pages/WhereToGetPage").then((m) => ({ Component: m.WhereToGetPage })) },
      { path: "market/portfolio", lazy: () => import("./pages/PortfolioPage").then((m) => ({ Component: m.PortfolioPage })) },
      { path: "market/try", lazy: () => import("./pages/TryMarketPage").then((m) => ({ Component: m.TryMarketPage })) },
      { path: "market/news", lazy: () => import("./pages/NewsPage").then((m) => ({ Component: m.NewsPage })) },
      ...(LIVE_SQL.auctions ? [{ path: "market/auctions", lazy: () => import("./pages/AuctionsPage").then((m) => ({ Component: m.AuctionsPage })) }] : []),
      { path: "market/stats", lazy: () => import("./pages/PintStatsPage").then((m) => ({ Component: m.PintStatsPage })) },
      { path: "market/news/:id", lazy: () => import("./pages/NewsPage").then((m) => ({ Component: m.StoryPage })) },
      { path: "wallet", lazy: () => import("./pages/WalletPage").then((m) => ({ Component: m.WalletPage })) },
      { path: "wallet/:id", lazy: () => import("./pages/VoucherPage").then((m) => ({ Component: m.VoucherPage })) },
      { path: "account", lazy: () => import("./pages/AccountPage").then((m) => ({ Component: m.AccountPage })) },
      { path: "account/help", lazy: () => import("./pages/AccountPage").then((m) => ({ Component: m.HelpPage })) },
      { path: "account/settings", lazy: () => import("./pages/AccountPage").then((m) => ({ Component: m.SettingsPage })) },
      { path: "account/preferences", element: <PreferencesPage /> },
      ...(LIVE_SQL.aiCore ? [
        { path: "account/taste", lazy: () => import("./pages/AiCorePages").then((m) => ({ Component: m.TastePage })) },
        { path: "account/alerts", lazy: () => import("./pages/AiCorePages").then((m) => ({ Component: m.AlertsPage })) },
        { path: "account/alerts/choose", lazy: () => import("./pages/AiCorePages").then((m) => ({ Component: m.AlertSettingsPage })) },
      ] : []),
      ...(LIVE_SQL.unlocks ? [{ path: "account/settings/features", lazy: () => import("./components/Unlocks").then((m) => ({ Component: m.FeaturesPage })) }] : []),
      { path: "account/about", lazy: () => import("./pages/AboutPage").then((m) => ({ Component: m.AboutPage })) },
      { path: "account/pubs/:id", lazy: () => import("./pages/OwnerPage").then((m) => ({ Component: m.OwnerPage })) },
      ...(LIVE_SQL.pubPortal ? [
        { path: "account/pubs", lazy: () => import("./pages/OwnerPage").then((m) => ({ Component: m.MyPubsPage })) },
        { path: "account/pubs/:id/team", lazy: () => import("./pages/PortalPages").then((m) => ({ Component: m.PubTeamPage })) },
        { path: "account/pubs/:id/report", lazy: () => import("./pages/PortalPages").then((m) => ({ Component: m.PubReportPage })) },
        { path: "account/work", lazy: () => import("./pages/PortalPages").then((m) => ({ Component: m.WorkPage })) },
        { path: "account/two-step", lazy: () => import("./pages/PortalPages").then((m) => ({ Component: m.TwoStepPage })) },
      ] : []),
      // Only once their SQL is run on live (config.ts LIVE_SQL)
      ...(LIVE_SQL.deleteAccount ? [{ path: "account/delete", lazy: () => import("./pages/DeleteAccountPage").then((m) => ({ Component: m.DeleteAccountPage })) }] : []),
      ...(LIVE_SQL.rewards ? [{ path: "account/price-scout", lazy: () => import("./pages/PriceScoutPage").then((m) => ({ Component: m.PriceScoutPage })) }] : []),
      { path: "account/ratings", lazy: () => import("./pages/RatingsPages").then((m) => ({ Component: m.MyRatingsPage })) },
      ...(LIVE_SQL.reports ? [{ path: "account/month", lazy: () => import("./pages/MyMonthPage").then((m) => ({ Component: m.MyMonthPage })) }] : []),
      ...(LIVE_SQL.crawls ? [
        { path: "account/crawls", lazy: () => import("./pages/CrawlsPage").then((m) => ({ Component: m.CrawlsPage })) },
        { path: "crawl/plan", lazy: () => import("./pages/CrawlPlanPage").then((m) => ({ Component: m.CrawlPlanPage })) },
        { path: "crawl/:code", lazy: () => import("./pages/CrawlsPage").then((m) => ({ Component: m.CrawlPage })) },
      ] : []),
      ...(LIVE_SQL.passport ? [{ path: "account/passport", lazy: () => import("./pages/PassportPage").then((m) => ({ Component: m.PassportPage })) }] : []),
      { path: "admin", lazy: () => import("./pages/AdminGate").then((m) => ({ Component: m.AdminGate })) },   // unlinked
      { path: "prices/best", lazy: () => import("./pages/RatingsPages").then((m) => ({ Component: m.BestRatedPage })) },
      { path: "friends", lazy: () => import("./pages/FriendsPage").then((m) => ({ Component: m.FriendsPage })) },
      { path: "friends/add", lazy: () => import("./pages/FriendsPage").then((m) => ({ Component: m.AddFriendPage })) },
      ...(LIVE_SQL.rounds ? [
        { path: "friends/ious", lazy: () => import("./pages/RoundsPages").then((m) => ({ Component: m.IousPage })) },
        { path: "friends/seat", lazy: () => import("./pages/RoundsPages").then((m) => ({ Component: m.SaveSeatPage })) },
      ] : []),
      { path: "friends/code", lazy: () => import("./pages/FriendsPage").then((m) => ({ Component: m.FriendCodePage })) },
      { path: "friends/privacy", lazy: () => import("./pages/FriendsPage").then((m) => ({ Component: m.FriendsPrivacyPage })) },
      { path: "friends/check-ins", lazy: () => import("./pages/FriendsPage").then((m) => ({ Component: m.MyCheckInsPage })) },
      { path: "friends/check-in", lazy: () => import("./pages/FriendsPage").then((m) => ({ Component: m.CheckInPickerPage })) },
      { path: "friends/check-in/:id", lazy: () => import("./pages/FriendsPage").then((m) => ({ Component: m.CheckInPage })) },
      { path: "privacy", lazy: () => import("./pages/PrivacyPage").then((m) => ({ Component: m.PrivacyPage })) },
      { path: "reset-password", lazy: () => import("./pages/ResetPasswordPage").then((m) => ({ Component: m.ResetPasswordPage })) },
      { path: "sign-in", element: <Navigate to="/account" replace /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true } } });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ServerGate><RouterProvider router={router} /></ServerGate>
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
