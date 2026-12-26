/** Picks the map strip for a route. Geometry is schematic: a representative airport per country (west/east for the US and Canada). */
import maps from "@/generated/maps.json";

type Point = [number, number];
const WORLD_HUBS = maps.world.hubs as unknown as Record<string, Point>;
const WORLD_METROS = maps.world.metros as unknown as Record<string, Point>;

const US_WEST = /\b(SFO|OAK|SJC|LAX|SAN|SEA|PDX|LAS|PHX|san francisco|los angeles|seattle|portland|san diego|san jose|las vegas|phoenix)\b/i;
const CA_WEST = /\b(YVR|YYC|YEG|vancouver|calgary|edmonton)\b/i;

export function hubFor(country: string, city = ""): string | null {
  if (country === "US") return US_WEST.test(city) ? "US-W" : "US-E";
  if (country === "CA") return CA_WEST.test(city) ? "CA-W" : "CA-E";
  return country in WORLD_HUBS ? country : null;
}

/** Static SVG mask for the strip, or null when we have no map for this pair. */
export function stripSrc(country: string, city: string, metroId: string): string | null {
  const hub = hubFor(country, city);
  return hub && metroId in WORLD_METROS ? `/maps/strip-${hub}-${metroId}.svg` : null;
}

export function worldPoint(kind: "hub" | "metro", id: string): Point | null {
  return (kind === "hub" ? WORLD_HUBS : WORLD_METROS)[id] ?? null;
}
export const STRIP = maps.strip;
export const WORLD = { w: maps.world.w, h: maps.world.h };

/** "San Francisco (SFO)" → "San Francisco" */
export function cityName(city: string): string {
  return city.replace(/\s*\([A-Z]{3}\)\s*$/, "");
}
