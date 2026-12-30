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
import { MarketPage } from "./pages/MarketPage";
import { NewsPage, StoryPage } from "./pages/NewsPage";
import { AccountPage, SettingsPage } from "./pages/AccountPage";
import { HomePage } from "./pages/HomePage";
import { PreferencesPage, StartPage, WelcomePage } from "./pages/WelcomePage";
import { ExploreStart } from "./components/ExplorePill";
import { WalletPage } from "./pages/WalletPage";
import { PricesPage } from "./pages/PricesPage";
import { PubPage } from "./pages/PubPage";
import { MyPubsPage, OwnerPage } from "./pages/OwnerPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { BestRatedPage, MyRatingsPage } from "./pages/RatingsPages";
import { AddFriendPage, CheckInPage, CheckInPickerPage, FriendCodePage, FriendsPage, FriendsPrivacyPage, MyCheckInsPage } from "./pages/FriendsPage";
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
      { path: "home", element: NEW_NAV ? <Navigate to="/map" replace /> : <HomePage /> },
      { path: "home/ask", lazy: () => import("./pages/AskPage").then((m) => ({ Component: m.AskPage })) },
      { path: "explore", element: NEW_NAV ? <Navigate to="/map" replace /> : <ExploreStart /> },
      { path: "prices", element: <PricesPage /> },
      { path: "prices/pub/:id", element: <PubPage /> },
      ...(LIVE_SQL.claims ? [{ path: "prices/pub/:id/claim", lazy: () => import("./pages/ClaimBarPage").then((m) => ({ Component: m.ClaimBarPage })) }] : []),
      { path: "prices/report", lazy: () => import("./pages/ReportPickerPage").then((m) => ({ Component: m.ReportPickerPage })) },
      // The map library is big, so the Map loads on demand
      { path: "map", lazy: () => import("./pages/MapPage").then((m) => ({ Component: m.MapPage })) },
      { path: "market", element: <MarketPage /> },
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
      { path: "market/news", element: <NewsPage /> },
      ...(LIVE_SQL.auctions ? [{ path: "market/auctions", lazy: () => import("./pages/AuctionsPage").then((m) => ({ Component: m.AuctionsPage })) }] : []),
      { path: "market/stats", lazy: () => import("./pages/PintStatsPage").then((m) => ({ Component: m.PintStatsPage })) },
      { path: "market/news/:id", element: <StoryPage /> },
      { path: "wallet", element: <WalletPage /> },
      { path: "wallet/:id", lazy: () => import("./pages/VoucherPage").then((m) => ({ Component: m.VoucherPage })) },
      { path: "account", element: <AccountPage /> },
      { path: "account/settings", element: <SettingsPage /> },
      { path: "account/preferences", element: <PreferencesPage /> },
      ...(LIVE_SQL.aiCore ? [
        { path: "account/taste", lazy: () => import("./pages/AiCorePages").then((m) => ({ Component: m.TastePage })) },
        { path: "account/alerts", lazy: () => import("./pages/AiCorePages").then((m) => ({ Component: m.AlertsPage })) },
        { path: "account/alerts/choose", lazy: () => import("./pages/AiCorePages").then((m) => ({ Component: m.AlertSettingsPage })) },
      ] : []),
      ...(LIVE_SQL.unlocks ? [{ path: "account/settings/features", lazy: () => import("./components/Unlocks").then((m) => ({ Component: m.FeaturesPage })) }] : []),
      { path: "account/about", lazy: () => import("./pages/AboutPage").then((m) => ({ Component: m.AboutPage })) },
      { path: "account/pubs/:id", element: <OwnerPage /> },
      ...(LIVE_SQL.pubPortal ? [
        { path: "account/pubs", element: <MyPubsPage /> },
        { path: "account/pubs/:id/team", lazy: () => import("./pages/PortalPages").then((m) => ({ Component: m.PubTeamPage })) },
        { path: "account/pubs/:id/report", lazy: () => import("./pages/PortalPages").then((m) => ({ Component: m.PubReportPage })) },
        { path: "account/work", lazy: () => import("./pages/PortalPages").then((m) => ({ Component: m.WorkPage })) },
        { path: "account/two-step", lazy: () => import("./pages/PortalPages").then((m) => ({ Component: m.TwoStepPage })) },
      ] : []),
      // Only once their SQL is run on live (config.ts LIVE_SQL)
      ...(LIVE_SQL.deleteAccount ? [{ path: "account/delete", lazy: () => import("./pages/DeleteAccountPage").then((m) => ({ Component: m.DeleteAccountPage })) }] : []),
      ...(LIVE_SQL.rewards ? [{ path: "account/price-scout", lazy: () => import("./pages/PriceScoutPage").then((m) => ({ Component: m.PriceScoutPage })) }] : []),
      { path: "account/ratings", element: <MyRatingsPage /> },
      ...(LIVE_SQL.reports ? [{ path: "account/month", lazy: () => import("./pages/MyMonthPage").then((m) => ({ Component: m.MyMonthPage })) }] : []),
      ...(LIVE_SQL.crawls ? [
        { path: "account/crawls", lazy: () => import("./pages/CrawlsPage").then((m) => ({ Component: m.CrawlsPage })) },
        { path: "crawl/plan", lazy: () => import("./pages/CrawlPlanPage").then((m) => ({ Component: m.CrawlPlanPage })) },
        { path: "crawl/:code", lazy: () => import("./pages/CrawlsPage").then((m) => ({ Component: m.CrawlPage })) },
      ] : []),
      ...(LIVE_SQL.passport ? [{ path: "account/passport", lazy: () => import("./pages/PassportPage").then((m) => ({ Component: m.PassportPage })) }] : []),
      { path: "admin", lazy: () => import("./pages/AdminGate").then((m) => ({ Component: m.AdminGate })) },   // unlinked
      { path: "prices/best", element: <BestRatedPage /> },
      { path: "friends", element: <FriendsPage /> },
      { path: "friends/add", element: <AddFriendPage /> },
      ...(LIVE_SQL.rounds ? [
        { path: "friends/ious", lazy: () => import("./pages/RoundsPages").then((m) => ({ Component: m.IousPage })) },
        { path: "friends/seat", lazy: () => import("./pages/RoundsPages").then((m) => ({ Component: m.SaveSeatPage })) },
      ] : []),
      { path: "friends/code", element: <FriendCodePage /> },
      { path: "friends/privacy", element: <FriendsPrivacyPage /> },
      { path: "friends/check-ins", element: <MyCheckInsPage /> },
      { path: "friends/check-in", element: <CheckInPickerPage /> },
      { path: "friends/check-in/:id", element: <CheckInPage /> },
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
