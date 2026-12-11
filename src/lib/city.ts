import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { CITIES_TABLE, LIVE_SQL } from "../config";
import { useAuth } from "./auth";

// Which city: the ONE place the web gets a city's money, time zone, map area and price limits from (city-ready, per
// pint-scraper's CAPE_TOWN_PLAN.md). Read from the server's `cities` table (the app chat's step A1); until that table
// exists, the built-in row below is used. It has exactly the planned columns, so nothing else in the web needs to change
// when the table arrives. Pages never write "London", "£", a centre point or a price limit themselves.
export interface City {
  id: string;                 // "london", "cape-town"
  name: string;               // "London"
  country: string;            // "GB"
  currency: string;           // "GBP"
  currency_symbol: string;    // "£"
  locale: string;             // "en_GB"
  time_zone: string;          // "Europe/London"
  centre_lat: number;
  centre_lng: number;
  min_lat: number; min_lng: number; max_lat: number; max_lng: number;   // the city's box
  price_min: number;          // the smallest price people can report or set
  price_max: number;
  serving_ml: number;         // what "a pint" means there: 568 London, 500 Cape Town
  compare_ml: number;         // the size prices are compared and ranked at: 568 London, 500 Cape Town
  launch_status: "public" | "testers";   // 42a: Cape Town is listed only to accounts on the server's tester list
  live: boolean;
  buying_enabled: boolean;
  /** Where "Sun's out" gets its weather (null = none yet for this city). Not in the plan's list: suggested for A1. */
  weather_source?: string | null;
  /** "R45" instead of "R45.00" for whole amounts (Cape Town, decided 1 Dec). Suggested for A1. */
  short_whole_amounts?: boolean;
}

/** Used until the `cities` table exists (the values the plan gives London) */
export const BUILT_IN_CITIES: City[] = [{
  id: "london", name: "London", country: "GB", currency: "GBP", currency_symbol: "£", locale: "en_GB",
  time_zone: "Europe/London", centre_lat: 51.515, centre_lng: -0.115,
  min_lat: 51.28, min_lng: -0.52, max_lat: 51.70, max_lng: 0.34,
  price_min: 1, price_max: 20, serving_ml: 568, compare_ml: 568, launch_status: "public", live: true, buying_enabled: true,
  weather_source: "met_office", short_whole_amounts: false,
}];

/** One row of the server's cities() (22a): its own names for a few fields (`_lon`, `whole_amounts_short`) */
export interface ServerCity {
  id: string; name: string; country: string; currency: string; currency_symbol: string; whole_amounts_short: boolean;
  locale: string; time_zone: string; centre_lat: number; centre_lon: number; min_lat: number; min_lon: number;
  max_lat: number; max_lon: number; price_min: number | string; price_max: number | string; serving_ml: number;
  compare_ml?: number; launch_status?: "public" | "testers"; buying_enabled: boolean; weather_source?: string | null;
}
// Where "Sun's out" gets its weather: the Met Office for London, and for every city once weather-now takes a city (43a:
// its site-specific readings cover anywhere, one reading per city at the city's centre)
const WEATHER: Record<string, string> = { london: "met_office" };
const weatherFor = (id: string) => (LIVE_SQL.cityWeather ? "met_office" : WEATHER[id] ?? null);

export function fromServer(r: ServerCity): City {
  return {
    id: r.id, name: r.name, country: r.country, currency: r.currency, currency_symbol: r.currency_symbol, locale: r.locale,
    time_zone: r.time_zone, centre_lat: Number(r.centre_lat), centre_lng: Number(r.centre_lon),
    min_lat: Number(r.min_lat), min_lng: Number(r.min_lon), max_lat: Number(r.max_lat), max_lng: Number(r.max_lon),
    price_min: Number(r.price_min), price_max: Number(r.price_max), serving_ml: Number(r.serving_ml),
    compare_ml: Number(r.compare_ml ?? r.serving_ml), launch_status: r.launch_status ?? "public", live: true,
    buying_enabled: !!r.buying_enabled, short_whole_amounts: !!r.whole_amounts_short,
    weather_source: r.weather_source ?? weatherFor(r.id),
  };
}

/** The live cities (cities() returns only live ones), or the built-in London row if they can't load */
export async function fetchCities(): Promise<City[]> {
  if (!CITIES_TABLE) return BUILT_IN_CITIES;
  const { data, error } = await supabase.rpc("cities");
  if (error || !Array.isArray(data) || !data.length) return BUILT_IN_CITIES;
  return (data as ServerCity[]).map(fromServer);
}

const KEY = "city";
function storedCity(): string | null {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

/** The chosen city (remembered in this browser), the list of live cities, and a way to switch */
export function useCity(): { city: City; cities: City[]; choose: (id: string) => void } {
  // Per account (42a): testers also get Cape Town, so the list is reloaded on sign-in and sign-out
  const { session } = useAuth();
  const { data: cities = BUILT_IN_CITIES } = useQuery({ queryKey: ["cities", session?.user.id ?? "guest"], queryFn: fetchCities, staleTime: 60 * 60_000 });
  const [chosen, setChosen] = useState<string | null>(storedCity);
  useEffect(() => {
    const onChange = () => setChosen(storedCity());
    window.addEventListener("city-changed", onChange);
    return () => window.removeEventListener("city-changed", onChange);
  }, []);
  // A city that isn't listed for this account (signed out, or not a tester) falls back to London
  const city = cities.find((c) => c.id === chosen) ?? cities.find((c) => c.id === LONDON) ?? cities[0];
  const choose = (id: string) => {
    try { localStorage.setItem(KEY, id); } catch { /* fine */ }
    setChosen(id);
    window.dispatchEvent(new Event("city-changed"));
  };
  return { city, cities, choose };
}

/** Money in the city's currency, exactly as the server's format_price (22a): "£5.90", "R45", "R45.50" */
export function money(value: number, city: City): string {
  const abs = Math.abs(value);
  const whole = Math.abs(abs - Math.round(abs)) < 0.005;
  const digits = city.short_whole_amounts && whole ? 0 : 2;
  return `${value < 0 ? "−" : ""}${city.currency_symbol}${abs.toFixed(digits)}`;
}

export const LONDON = "london";
/** The city argument for the server's city-aware functions (42a): sent only outside London, so London's calls stay
 *  exactly as they are on live */
export const cityArg = (city: City): { p_city?: string } => (city.id === LONDON ? {} : { p_city: city.id });

/** "440 ml": a drink's own size, shown only outside London when it's known (London prices are pints, as today) */
export function sizeText(servingMl: number | null | undefined, city: City): string | null {
  return city.id !== LONDON && servingMl ? `${servingMl} ml` : null;
}
/** "R45 · 440 ml" outside London when the size is known; otherwise just the price */
export function priceWithSize(price: number, servingMl: number | null | undefined, city: City): string {
  const size = sizeText(servingMl, city);
  return size ? `${money(price, city)} · ${size}` : money(price, city);
}
/** The server's compare_price: the price at the city's compare size, rounded to 2 places */
export const comparePrice = (price: number, servingMl: number | null | undefined, city: City) =>
  Math.round((price * city.compare_ml) / (servingMl || city.serving_ml) * 100) / 100;
/** "R51 per 500 ml", under prices that are compared or ranked; null in London (unchanged there) and when the size is
 *  already the compare size (a 500 ml price needs no "per 500 ml", 11 Dec) */
export function perCompareText(price: number, servingMl: number | null | undefined, city: City): string | null {
  if (city.id === LONDON || (servingMl || city.serving_ml) === city.compare_ml) return null;
  return `${money(comparePrice(price, servingMl, city), city)} per ${city.compare_ml} ml`;
}

/** "pint" or "500 ml": what a price is for in this city */
export const servingLabel = (city: City) => (city.serving_ml === 568 ? "pint" : `${city.serving_ml} ml`);

/** Is this point inside the city's box? */
export const inCity = (city: City, lat: number, lng: number) =>
  lat >= city.min_lat && lat <= city.max_lat && lng >= city.min_lng && lng <= city.max_lng;

/** Hours and minutes now in the city's time zone, and the weekday (0 = Sunday) */
export function cityClock(city: City, date = new Date()): { weekday: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: city.time_zone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { weekday, minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

/** A pub's own city, from where it is (the app's Pub.city: pubs.city_id isn't readable by players), else the city on
 *  screen. A pub's prices always show in its own city's money, whichever city the chip shows */
export function usePubCity(pub: { latitude: number; longitude: number } | null | undefined): City {
  const { city, cities } = useCity();
  if (!pub) return city;
  return cities.find((c) => inCity(c, pub.latitude, pub.longitude)) ?? city;
}
