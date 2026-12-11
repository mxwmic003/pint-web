import { cityAt } from "../components/CityChip";
import type { City } from "./city";

// "You're in Cape Town. Switch to Cape Town?" (42a): worked out on this device from each listed city's box, never sent,
// never a radius. Shown when you're inside a listed city that isn't the one selected, at most once per trip: once
// answered, not again until this device has been seen outside that city's box.
const KEY = "cityTripAnswered";
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = (v: string | null) => { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch { /* fine */ } };

/** The city to offer, or null. Also ends a trip once you've left the city you answered for. */
export function cityToOffer(cities: City[], selected: City, lat: number, lng: number): City | null {
  const here = cityAt(cities, lat, lng);
  const answered = read();
  if (answered && here?.id !== answered) write(null);         // left that city's box: the next visit is a new trip
  if (!here || here.id === selected.id) return null;
  return read() === here.id ? null : here;
}

/** "Switch" or "Not now": either way, not again this trip */
export const answerCityOffer = (city: City) => write(city.id);
