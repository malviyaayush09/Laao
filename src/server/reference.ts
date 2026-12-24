import "server-only";
import { cache } from "react";
import { serviceClient } from "@/server/db/clients";
import type { Tables } from "@/server/db/types";

/** Reference data is public config; read it once per request with the service client. */
export const getReference = cache(async () => {
  const db = serviceClient();
  const [countries, cities, categories, fees] = await Promise.all([
    db.from("countries").select("*").order("name"),
    db.from("cities").select("*").order("name"),
    db.from("categories").select("*").order("sort"),
    db.from("fees_config").select("*").lte("effective_from", new Date().toISOString().slice(0, 10)).order("effective_from", { ascending: false }).limit(1),
  ]);
  const cityRows = cities.data ?? [];
  return {
    countries: countries.data ?? [],
    originCountries: (countries.data ?? []).filter((c) => c.code !== "IN"),
    cities: cityRows,
    /** Indian metros only (destinations). */
    metros: cityRows.filter((c) => c.country_code === "IN" && c.metro_id === c.id),
    indianCities: cityRows.filter((c) => c.country_code === "IN"),
    categories: categories.data ?? [],
    fees: fees.data?.[0] ?? null,
    cityById: new Map<string, Tables<"cities">>(cityRows.map((c) => [c.id, c])),
  };
});

export function metroOf(cityId: string, cityById: Map<string, Tables<"cities">>): string {
  return cityById.get(cityId)?.metro_id ?? cityId;
}

export const POLICY_VERSION = "2026-12-draft-1";
