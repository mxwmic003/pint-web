import { IS_TEST_PROJECT } from "../config";
import { supabase } from "./supabase";
import { LONDON, type City } from "./city";

// "Sun's out" (the app's SunAndWeather.swift): the sun's height is worked out here (the same formulas as SunCalc, no
// service needed) at the city's centre, and the weather is the server's saved reading for the city, if it has one
// (London: the Met Office, "Data supplied by the Met Office"). It doesn't check a garden's shade from buildings.
const rad = Math.PI / 180;
const dayMs = 86_400_000, j1970 = 2_440_588, j2000 = 2_451_545, obliquity = rad * 23.4397;
export const GARDEN_ALTITUDE = 10;

const days = (date: Date) => date.getTime() / dayMs - 0.5 + j1970 - j2000;
const fromJulian = (j: number) => new Date((j + 0.5 - j1970) * dayMs);
const meanAnomaly = (d: number) => rad * (357.5291 + 0.98560028 * d);
const eclipticLongitude = (m: number) => m + rad * (1.9148 * Math.sin(m) + 0.02 * Math.sin(2 * m) + 0.0003 * Math.sin(3 * m)) + rad * 102.9372 + Math.PI;
const declination = (l: number) => Math.asin(Math.sin(obliquity) * Math.sin(l));
const rightAscension = (l: number) => Math.atan2(Math.sin(l) * Math.cos(obliquity), Math.cos(l));

/** The sun's height above the horizon, in degrees */
export function sunAltitude(date: Date, lat: number, lng: number): number {
  const d = days(date), lw = rad * -lng, phi = rad * lat;
  const l = eclipticLongitude(meanAnomaly(d));
  const hourAngle = rad * (280.16 + 360.9856235 * d) - lw - rightAscension(l);
  const dec = declination(l);
  return Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(hourAngle)) / rad;
}

/** When the sun drops below `degrees` this afternoon (-0.833 = sunset); null if it doesn't */
export function sunSetting(below: number, day: Date, lat: number, lng: number): Date | null {
  const lw = rad * -lng, phi = rad * lat;
  const cycle = Math.round(days(day) - 0.0009 - lw / (2 * Math.PI));
  const approxNoon = 0.0009 + lw / (2 * Math.PI) + cycle;
  const m = meanAnomaly(approxNoon), l = eclipticLongitude(m), dec = declination(l);
  const cosHour = (Math.sin(rad * below) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
  if (Math.abs(cosHour) > 1) return null;
  const approxSet = 0.0009 + (Math.acos(cosHour) + lw) / (2 * Math.PI) + cycle;
  return fromJulian(j2000 + approxSet + 0.0053 * Math.sin(m) - 0.0069 * Math.sin(2 * l));
}

export interface Weather { sunny: boolean | null; summary: string | null; temperature: number | null; fetched_at: string | null }
export const WEATHER_CREDIT: Record<string, string> = { met_office: "Data supplied by the Met Office" };

/** The city's weather now: the one shared reading (refreshed by weather-now at most every 30 minutes) */
export async function fetchWeather(city: City): Promise<Weather | null> {
  if (city.weather_source !== "met_office") return null; // the only source so far
  // The weather-now function shares one Met Office reading with the app and refreshes it when it's over 30 minutes old;
  // if it can't be reached, read the last saved reading instead
  // (Not in the browser tests: the test project has no Met Office key, and their address isn't one the function allows.)
  // Outside London it names the city (43a); London's call is exactly as before
  const body = city.id === LONDON ? undefined : { city: city.id };
  const fresh = IS_TEST_PROJECT ? null : await supabase.functions.invoke("weather-now", body ? { body } : undefined).catch(() => null);
  const w = fresh?.data as (Weather & { available?: boolean; city_id?: string }) | null | undefined;
  if (!fresh?.error && w && w.available !== false && w.fetched_at && readingIsFor(city, w.city_id)) {
    return { sunny: !!w.sunny, summary: w.summary, temperature: w.temperature, fetched_at: w.fetched_at };
  }
  if (city.id !== LONDON) return null;   // only London has a saved reading to fall back on
  const { data, error } = await supabase.from("london_weather").select("sunny, summary, temperature, fetched_at").eq("id", 1).maybeSingle();
  if (error || !data) return null;
  return data as Weather;
}

/** Why the sun isn't out (null = it is) */
export function sunReason(city: City, weather: Weather | null, date = new Date()): string | null {
  const altitude = sunAltitude(date, city.centre_lat, city.centre_lng);
  if (altitude < 0) return "The sun's down";
  if (altitude < GARDEN_ALTITUDE) return "The sun's too low for gardens";
  if (!weather || weather.sunny == null) return city.weather_source ? "No weather reading yet" : `No weather for ${city.name} yet`;
  if (weather.fetched_at && date.getTime() - new Date(weather.fetched_at).getTime() > 2 * 3600_000) return "No recent weather reading";
  return weather.sunny ? null : `${weather.summary ?? "Cloudy"} in ${city.name} now`;
}

/** Outside London a reading counts only if it names that city (43a): an older weather-now ignores the city and answers
 *  with London's reading and no city_id, and Cape Town must never show London's weather (the same rule as the app) */
export const readingIsFor = (city: City, cityId: string | undefined) => city.id === LONDON || cityId === city.id;
