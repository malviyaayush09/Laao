"use client";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { ChevronRightIcon } from "@/components/laao/icons";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Checkbox, Field, FormSection, Input, Select, Textarea } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { addDays, todayIst } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import { useKeepTyped } from "@/lib/use-keep-typed";
import { settle } from "@/lib/settle";
import { createTrip, earningsPreview } from "@/server/actions/trips";

interface Props {
  countries: { code: string; name: string }[];
  origins: { id: string; name: string; country: string }[];
  pickups: boolean;
  cities: { id: string; name: string }[];
  categories: { slug: string; name: string }[];
  defaultCity: string;
}

const OTHER = "other";

export function TripForm({ countries, origins, pickups, cities, categories, defaultCity }: Props) {
  const t = useTranslations("trip");
  const tc = useTranslations("common");
  const router = useRouter();
  const typed = useKeepTyped<HTMLFormElement>();
  const [fromCountry, setFromCountry] = useState("");
  const [fromCityId, setFromCityId] = useState("");
  const [toCityId, setToCityId] = useState(defaultCity);
  const [arrivalDate, setArrivalDate] = useState("");
  const [preview, setPreview] = useState<{ count: number; totalRewardPaise: number } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!fromCountry || !toCityId) return;
    let live = true;
    void earningsPreview({ fromCountry, toCityId, arrivalDate: arrivalDate || undefined }).then((r) => {
      if (live && r.ok) setPreview(r.data);
    });
    return () => { live = false; };
  }, [fromCountry, toCityId, arrivalDate]);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setErrors({});
    setFormError(null);
    start(async () => {
      const res = await settle(createTrip({
        fromCountry, fromCityId: fromCityId && fromCityId !== OTHER ? fromCityId : null, fromCity: String(f.get("fromCity") ?? ""), acceptsPickups: f.get("acceptsPickups") === "on", toCityId, arrivalDate,
        departureDate: (f.get("departureDate") as string) || null,
        spareWeightKg: Number(f.get("spareWeightKg")), maxItemValueRupees: Number(f.get("maxItemValueRupees")),
        categories: f.getAll("categories").map(String), handoverOptions: f.getAll("handover").map(String) as ("airport" | "meetup" | "courier")[],
        passengerClass: (f.get("passengerClass") as "resident_or_indian_origin" | "foreign_tourist") ?? "resident_or_indian_origin",
        flightNumber: (f.get("flightNumber") as string) || null, note: (f.get("note") as string) || null,
        visibility: f.get("visibility") === "circles" ? "circles" : "public",
      }));
      if (!res.ok) {
        setErrors(res.fields ?? {});
        setFormError(tc("error"));
        return;
      }
      router.push(`/trips/${res.data.id}?posted=1`);
    });
  }

  const err = (k: string) => (errors[k] ? tc("required") : undefined);
  const today = todayIst();

  return (
    <form ref={typed} onSubmit={submit} className="flex flex-col gap-7" noValidate>
      <section aria-live="polite" className="bleed inline-only bg-sea px-4 py-5 lg:px-6" data-testid="earnings-preview">
        {preview ? (
          <>
            {preview.count > 0 ? <p className="text-2xl font-extrabold tabular-nums tracking-tight">{formatInr(preview.totalRewardPaise)}</p> : null}
            <p className={preview.count > 0 ? "mt-1" : "text-lg font-extrabold leading-tight"}>{t("earningsPreview", { count: preview.count })}</p>
          </>
        ) : (
          <p className="text-lg font-extrabold leading-tight">{t("earningsHint")}</p>
        )}
      </section>

      <FormSection title={t("route")}>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("fromCountry")} htmlFor="fromCountry" error={err("fromCountry")}>
            <Select id="fromCountry" required value={fromCountry} onChange={(e) => { setFromCountry(e.target.value); setFromCityId(""); }}>
              <option value="" disabled />
              {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label={t("toCity")} htmlFor="toCityId" error={err("toCityId")}>
            <Select id="toCityId" required value={toCityId} onChange={(e) => setToCityId(e.target.value)}>
              <option value="" disabled />
              {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
        </div>
        <Field label={t("fromCity")} htmlFor="fromCityId" error={err("fromCityId")}>
          <Select id="fromCityId" required disabled={!fromCountry} value={fromCityId} onChange={(e) => setFromCityId(e.target.value)}>
            <option value="" disabled />
            {origins.filter((o) => o.country === fromCountry).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            <option value={OTHER}>{t("otherCity")}</option>
          </Select>
        </Field>
        {fromCityId === OTHER ? (
          <Field label={t("otherCityName")} htmlFor="fromCity" error={err("fromCity")}>
            <Input id="fromCity" name="fromCity" required minLength={2} maxLength={80} />
          </Field>
        ) : null}
        <Field label={t("arrivalDate")} htmlFor="arrivalDate" error={err("arrivalDate")}>
          <Input id="arrivalDate" type="date" required min={today} max={addDays(today, 365)} value={arrivalDate} onChange={(e) => setArrivalDate(e.target.value)} />
        </Field>
      </FormSection>

      <FormSection title={t("carry")}>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("spareWeight")} htmlFor="spareWeightKg" error={err("spareWeightKg")}>
            <Input id="spareWeightKg" name="spareWeightKg" type="number" inputMode="decimal" min={0.5} max={50} step={0.5} defaultValue={3} required />
          </Field>
          <Field label={t("maxValue")} htmlFor="maxItemValueRupees" error={err("maxItemValueRupees")}>
            <Input id="maxItemValueRupees" name="maxItemValueRupees" type="number" inputMode="numeric" min={500} step={500} defaultValue={50000} required />
          </Field>
        </div>
        <div role="radiogroup" aria-labelledby="pc-l" className="flex flex-col">
          <p id="pc-l" className="text-sm font-semibold">{t("passengerClass")}</p>
          {(["resident_or_indian_origin", "foreign_tourist"] as const).map((c) => (
            <label key={c} className="flex min-h-11 items-center gap-3 text-sm">
              <input type="radio" name="passengerClass" value={c} defaultChecked={c === "resident_or_indian_origin"} className="size-5 accent-[var(--fg)]" />
              {t(`class_${c}`)}
            </label>
          ))}
          <p className="text-xs text-muted">{tc("notLegalAdvice")}</p>
        </div>
        {pickups && fromCityId !== OTHER ? (
          <div>
            <Checkbox name="acceptsPickups" label={t("acceptsPickups")} />
            <p className="pl-8 text-xs text-muted">{t("acceptsPickupsHint")}</p>
          </div>
        ) : null}
      </FormSection>

      <FormSection title={t("meet")}>
        <div className="flex flex-col">
          {(["airport", "meetup", "courier"] as const).map((h) => (
            <Checkbox key={h} name="handover" value={h} defaultChecked={h === "meetup"} label={t(`handover_${h}`)} />
          ))}
        </div>
      </FormSection>

      <details className="group border-t border-line pt-3">
        <summary className="flex min-h-11 cursor-pointer items-center gap-1.5 text-lg font-extrabold tracking-tight">{t("more")}<ChevronRightIcon className="transition-transform group-open:rotate-90" /></summary>
        <div className="mt-3 flex flex-col gap-4">
          <div role="group" aria-labelledby="cat-l">
            <p id="cat-l" className="text-sm font-semibold">{t("categories")}</p>
            <p className="text-xs text-muted">{t("categoriesHint")}</p>
            <div className="mt-1 grid grid-cols-2">
              {categories.map((c) => <Checkbox key={c.slug} name="categories" value={c.slug} label={c.name} />)}
            </div>
          </div>
          <Field label={t("departureDate")} htmlFor="departureDate" optionalLabel={tc("optional")}>
            <Input id="departureDate" name="departureDate" type="date" min={today} max={arrivalDate || undefined} />
          </Field>
          <Field label={t("flightNumber")} htmlFor="flightNumber" optionalLabel={tc("optional")} error={err("flightNumber")}>
            <Input id="flightNumber" name="flightNumber" placeholder="AI 176" autoCapitalize="characters" />
          </Field>
          <Field label={t("note")} htmlFor="note" optionalLabel={tc("optional")}>
            <Textarea id="note" name="note" maxLength={500} />
          </Field>
          <Field label={t("visibility")} htmlFor="visibility">
            <Select id="visibility" name="visibility" defaultValue="public">
              <option value="public">{t("vis_public")}</option>
              <option value="circles">{t("vis_circles")}</option>
            </Select>
          </Field>
        </div>
      </details>

      {formError ? <Alert>{formError}</Alert> : null}
      <Button type="submit" size="full" disabled={pending || !fromCountry || !fromCityId || !toCityId || !arrivalDate}>{pending ? tc("saving") : t("submit")}</Button>
    </form>
  );
}
