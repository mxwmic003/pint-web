import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { CITIES_TABLE } from "../config";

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
  price_min: 1, price_max: 20, serving_ml: 568, live: true, buying_enabled: true,
  weather_source: "met_office", short_whole_amounts: false,
}];

export async function fetchCities(): Promise<City[]> {
  if (!CITIES_TABLE) return BUILT_IN_CITIES;
  const { data, error } = await supabase.from("cities").select("*").eq("live", true).order("name");
  if (error || !data?.length) return BUILT_IN_CITIES; // no cities table yet (or nothing live): the built-in row
  return data as City[];
}

const KEY = "city";
function storedCity(): string | null {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

/** The chosen city (remembered in this browser), the list of live cities, and a way to switch */
export function useCity(): { city: City; cities: City[]; choose: (id: string) => void } {
  const { data: cities = BUILT_IN_CITIES } = useQuery({ queryKey: ["cities"], queryFn: fetchCities, staleTime: 60 * 60_000 });
  const [chosen, setChosen] = useState<string | null>(storedCity);
  useEffect(() => {
    const onChange = () => setChosen(storedCity());
    window.addEventListener("city-changed", onChange);
    return () => window.removeEventListener("city-changed", onChange);
  }, []);
  const city = cities.find((c) => c.id === chosen) ?? cities[0];
  const choose = (id: string) => {
    try { localStorage.setItem(KEY, id); } catch { /* fine */ }
    setChosen(id);
    window.dispatchEvent(new Event("city-changed"));
  };
  return { city, cities, choose };
}

/** Money in the city's currency: "£5.90", "R45", "R45.50" */
export function money(value: number, city: City): string {
  const whole = Math.abs(value - Math.round(value)) < 0.005;
  const digits = city.short_whole_amounts && whole ? 0 : 2;
  return new Intl.NumberFormat(city.locale.replace("_", "-"), {
    style: "currency", currency: city.currency, minimumFractionDigits: digits, maximumFractionDigits: digits,
  }).format(value);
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
