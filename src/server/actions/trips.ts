"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { compareDates, isIsoDate, todayIst } from "@/lib/dates";
import { rupeesToPaise } from "@/lib/money";
import { actionViewer } from "@/server/auth";
import { serviceClient } from "@/server/db/clients";
import { serverEnv } from "@/server/env";
import { rematch } from "@/server/matching/service";
import { type ActionResult, fail, ok, toFailure } from "./result";

const isoDate = z.string().refine(isIsoDate, "invalid_date");

const tripSchema = z.object({
  fromCountry: z.string().regex(/^[A-Z]{2}$/).refine((c) => c !== "IN", "invalid"),
  /** A listed departure area, or null with the city typed in fromCity. */
  fromCityId: z.string().regex(/^[a-z0-9-]+$/).nullable(),
  fromCity: z.string().trim().max(80),
  acceptsPickups: z.boolean().default(false),
  toCityId: z.string().regex(/^[a-z0-9-]+$/),
  arrivalDate: isoDate,
  departureDate: isoDate.nullable(),
  spareWeightKg: z.coerce.number().min(0.5).max(50),
  maxItemValueRupees: z.coerce.number().int().min(500).max(10_00_000),
  categories: z.array(z.string().regex(/^[a-z_]+$/)).max(20),
  handoverOptions: z.array(z.enum(["airport", "meetup", "courier"])).min(1),
  passengerClass: z.enum(["resident_or_indian_origin", "foreign_tourist"]),
  flightNumber: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2}\s?\d{1,4}[A-Z]?$/).nullable(),
  note: z.string().trim().max(500).nullable(),
  visibility: z.enum(["public", "circles"]),
}).refine((v) => v.fromCityId || v.fromCity.length >= 2, { path: ["fromCity"], message: "required" })
  .refine((v) => compareDates(v.arrivalDate, todayIst()) >= 0, { path: ["arrivalDate"], message: "past" })
  .refine((v) => !v.departureDate || compareDates(v.departureDate, v.arrivalDate) <= 0, { path: ["departureDate"], message: "after_arrival" });

export type TripInput = z.input<typeof tripSchema>;

export async function createTrip(input: TripInput): Promise<ActionResult<{ id: string }>> {
  try {
    const viewer = await actionViewer();
    const v = tripSchema.parse(input);
    const db = serviceClient();
    const [{ data: city }, { data: country }, { data: from }] = await Promise.all([
      db.from("cities").select("id").eq("id", v.toCityId).eq("country_code", "IN").maybeSingle(),
      db.from("countries").select("code").eq("code", v.fromCountry).maybeSingle(),
      v.fromCityId ? db.from("cities").select("id, name, iata").eq("id", v.fromCityId).eq("country_code", v.fromCountry).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    if (!city || !country) return fail("invalid_input", { toCityId: "invalid" });
    if (v.fromCityId && !from) return fail("invalid_input", { fromCityId: "invalid" });
    const { data, error } = await db.from("trips").insert({
      traveller_id: viewer.id, from_country: v.fromCountry, from_city: from ? `${from.name}${from.iata ? ` (${from.iata})` : ""}` : v.fromCity, from_city_id: from?.id ?? null,
      accepts_pickups: v.acceptsPickups && from !== null && serverEnv().PICKUPS_ENABLED === "true", to_city_id: v.toCityId,
      arrival_date: v.arrivalDate, departure_date: v.departureDate, spare_weight_kg: v.spareWeightKg,
      max_item_value_paise: rupeesToPaise(v.maxItemValueRupees), categories: v.categories, handover_options: v.handoverOptions,
      passenger_class: v.passengerClass, flight_number: v.flightNumber, note: v.note, visibility: v.visibility,
    }).select("id").single();
    if (error) throw error;
    await rematch({ tripId: data.id });
    revalidatePath("/[locale]", "layout");
    return ok({ id: data.id });
  } catch (e) {
    return toFailure(e);
  }
}

/** Earnings preview: open requests on this route (Any-country included) and the sum of their rewards. */
export async function earningsPreview(input: { fromCountry: string; toCityId: string; arrivalDate?: string }): Promise<ActionResult<{ count: number; totalRewardPaise: number }>> {
  try {
    const v = z.object({ fromCountry: z.string().regex(/^[A-Z]{2}$/), toCityId: z.string().regex(/^[a-z0-9-]+$/), arrivalDate: isoDate.optional() }).parse(input);
    const db = serviceClient();
    const { data: city } = await db.from("cities").select("metro_id").eq("id", v.toCityId).maybeSingle();
    const { data: metroCities } = await db.from("cities").select("id").eq("metro_id", city?.metro_id ?? v.toCityId);
    let q = db.from("requests").select("reward_paise").eq("status", "open").in("deliver_city_id", (metroCities ?? []).map((c) => c.id))
      .or(`from_country.eq.${v.fromCountry},from_country.is.null`);
    if (v.arrivalDate) q = q.or(`needed_by.is.null,needed_by.gte.${v.arrivalDate}`);
    const { data } = await q.limit(1000);
    const rows = data ?? [];
    return ok({ count: rows.length, totalRewardPaise: rows.reduce((s, r) => s + r.reward_paise, 0) });
  } catch (e) {
    return toFailure(e);
  }
}

export async function cancelTrip(input: { tripId: string }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const { tripId } = z.object({ tripId: z.string().uuid() }).parse(input);
    const db = serviceClient();
    const { data: open } = await db.from("deals").select("id").eq("trip_id", tripId).in("status", ["ACCEPTED", "PURCHASED", "IN_TRANSIT", "LANDED"]).limit(1);
    if (open?.length) return fail("has_active_deals");
    const { error } = await db.from("trips").update({ status: "cancelled" }).eq("id", tripId).eq("traveller_id", viewer.id);
    if (error) throw error;
    await db.from("matches").update({ is_stale: true }).eq("trip_id", tripId);
    revalidatePath("/[locale]", "layout");
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}
