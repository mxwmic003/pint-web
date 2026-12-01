import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createHashRouter, Navigate, RouterProvider } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./lib/auth";
import { startMonitoring } from "./lib/monitoring";
import "./lib/install"; // catch the browser's one-time install prompt early
import { applyAppearance, loadAppearance } from "./lib/theme";
import { Layout } from "./components/Layout";
import { MarketPage } from "./pages/MarketPage";
import { NewsPage, StoryPage } from "./pages/NewsPage";
import { AccountPage } from "./pages/AccountPage";
import { WalletPage } from "./pages/WalletPage";
import { PricesPage } from "./pages/PricesPage";
import { PubPage } from "./pages/PubPage";
import { OwnerPage } from "./pages/OwnerPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import "./styles.css";

startMonitoring();
applyAppearance(loadAppearance());

// Hash addresses (#/market) because GitHub Pages can only serve real files
const router = createHashRouter([
  {
    path: "/",
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="/market" replace /> },
      { path: "prices", element: <PricesPage /> },
      { path: "prices/pub/:id", element: <PubPage /> },
      // The map library is big, so the Map loads on demand
      { path: "map", lazy: () => import("./pages/MapPage").then((m) => ({ Component: m.MapPage })) },
      { path: "market", element: <MarketPage /> },
      // Pages with charts load on demand, so the market list opens quickly
      { path: "market/drink/:name", lazy: () => import("./pages/DrinkPage").then((m) => ({ Component: m.DrinkPage })) },
      { path: "market/portfolio", lazy: () => import("./pages/PortfolioPage").then((m) => ({ Component: m.PortfolioPage })) },
      { path: "market/news", element: <NewsPage /> },
      { path: "market/news/:id", element: <StoryPage /> },
      { path: "wallet", element: <WalletPage /> },
      { path: "account", element: <AccountPage /> },
      { path: "account/pubs/:id", element: <OwnerPage /> },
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
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
