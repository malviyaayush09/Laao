import "server-only";
import { todayIst } from "@/lib/dates";
import { serviceClient } from "@/server/db/clients";
import { fx } from "@/server/providers";

/** Today's INR-per-unit rate for a currency, cached in fx_rates (one provider call per day). */
export async function inrPerUnit(currency: string): Promise<{ rate: number; date: string }> {
  const c = currency.toUpperCase();
  if (c === "INR") return { rate: 1, date: todayIst() };
  const db = serviceClient();
  const date = todayIst();
  const { data } = await db.from("fx_rates").select("inr_per_unit").eq("date", date).eq("quote", c).maybeSingle();
  if (data) return { rate: Number(data.inr_per_unit), date };
  const rates = await fx().getDailyRates(date);
  const rows = Object.entries(rates).filter(([q]) => /^[A-Z]{3}$/.test(q) && q !== "INR").map(([quote, r]) => ({ date, quote, inr_per_unit: r, source: process.env.FX_PROVIDER ?? "mock" }));
  if (rows.length) await db.from("fx_rates").upsert(rows, { onConflict: "date,quote" });
  const rate = rates[c];
  if (!rate) {
    const { data: last } = await db.from("fx_rates").select("inr_per_unit, date").eq("quote", c).order("date", { ascending: false }).limit(1).maybeSingle();
    if (!last) throw new Error(`No FX rate for ${c}`);
    return { rate: Number(last.inr_per_unit), date: last.date };
  }
  return { rate, date };
}
