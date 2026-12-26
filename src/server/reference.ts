import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { serviceClient } from "@/server/db/clients";
import type { Tables } from "@/server/db/types";

export const REFERENCE_TAG = "reference";

/** Raw reference rows, cached across requests for 10 minutes (admin config edits revalidate the tag). */
const loadReferenceRows = unstable_cache(async () => {
  const db = serviceClient();
  const [countries, cities, categories, fees] = await Promise.all([
    db.from("countries").select("*").order("name"),
    db.from("cities").select("*").order("name"),
    db.from("categories").select("*").order("sort"),
    db.from("fees_config").select("*").lte("effective_from", new Date().toISOString().slice(0, 10)).order("effective_from", { ascending: false }).limit(1),
  ]);
  return { countries: countries.data ?? [], cities: cities.data ?? [], categories: categories.data ?? [], fees: fees.data?.[0] ?? null };
}, ["reference-v2"], { revalidate: 600, tags: [REFERENCE_TAG] });

/** Reference data (public config) with lookup maps; per request. */
export const getReference = cache(async () => {
  const raw = await loadReferenceRows();
  const countries = { data: raw.countries };
  const categories = { data: raw.categories };
  const cityRows = raw.cities;
  return {
    countries: countries.data ?? [],
    originCountries: (countries.data ?? []).filter((c) => c.code !== "IN"),
    cities: cityRows,
    /** Departure areas abroad, where a pickup can happen. */
    originMetros: cityRows.filter((c) => c.country_code !== "IN" && c.metro_id === c.id),
    /** Indian metros only (destinations). */
    metros: cityRows.filter((c) => c.country_code === "IN" && c.metro_id === c.id),
    indianCities: cityRows.filter((c) => c.country_code === "IN"),
    categories: categories.data ?? [],
    fees: raw.fees,
    cityById: new Map<string, Tables<"cities">>(cityRows.map((c) => [c.id, c])),
  };
});

export function metroOf(cityId: string, cityById: Map<string, Tables<"cities">>): string {
  return cityById.get(cityId)?.metro_id ?? cityId;
}

export const POLICY_VERSION = "2026-12-draft-1";
