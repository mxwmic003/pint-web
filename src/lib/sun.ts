import { supabase } from "./supabase";
import type { City } from "./city";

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

/** The city's saved weather reading (read-only: the app's weather-now function refreshes it) */
export async function fetchWeather(city: City): Promise<Weather | null> {
  if (city.weather_source !== "met_office") return null; // the only source so far (its table is London's)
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
