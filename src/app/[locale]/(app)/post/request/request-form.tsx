"use client";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { Case } from "@/components/laao/case";
import { LandedCostCard } from "@/components/laao/landed-cost-card";
import { PhotoPicker } from "@/components/laao/photo-strip";
import { Thing } from "@/components/laao/thing";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Checkbox, Field, FormSection, Input, Select, Textarea } from "@/components/ui/field";
import { Link, useRouter } from "@/i18n/navigation";
import { addDays, todayIst } from "@/lib/dates";
import { formatInr, fromMinor } from "@/lib/money";
import { sendRequestPhotos } from "@/lib/request-photos";
import { thingFor } from "@/lib/things";
import { useKeepTyped } from "@/lib/use-keep-typed";
import { settle } from "@/lib/settle";
import { createRequest, previewProductLink, type Quote, quoteRequest } from "@/server/actions/requests";

interface Props {
  head: ReactNode;
  countries: { code: string; name: string; currency: string }[];
  currencies: string[];
  cities: { id: string; name: string }[];
  categories: { slug: string; name: string; weight: number }[];
  defaultCity: string;
}

export function RequestForm({ head, countries, currencies, cities, categories, defaultCity }: Props) {
  const t = useTranslations("request");
  const tc = useTranslations("common");
  const tr = useTranslations("restricted");
  const tt = useTranslations("trip");
  const router = useRouter();
  const typed = useKeepTyped<HTMLFormElement>();
  const [url, setUrl] = useState("");
  const [fetching, setFetching] = useState(false);
  const [prefilled, setPrefilled] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [v, setV] = useState({
    title: "", categorySlug: "electronics", quantity: "1", price: "", currency: "USD", indiaPrice: "", reward: "",
    fromCountry: "US", deliverCityId: defaultCity, neededBy: "", weight: "0.5", acceptsDuty: false, notes: "",
  });
  const [quote, setQuote] = useState<Quote | null>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const weightTouched = useRef(false);
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((p) => ({ ...p, [k]: val }));

  // Link autofill: silent fallback to manual entry on any failure.
  async function autofill(link: string) {
    if (!/^https?:\/\/\S+$/i.test(link)) return;
    setFetching(true);
    const res = await settle(previewProductLink({ url: link }));
    setFetching(false);
    if (!res.ok || !res.data) return;
    const p = res.data;
    setV((prev) => ({
      ...prev,
      title: p.title ?? prev.title,
      price: p.priceMinor && p.currency ? String(fromMinor(p.priceMinor, p.currency)) : prev.price,
      currency: p.currency && currencies.includes(p.currency) ? p.currency : prev.currency,
    }));
    setImageUrl(p.imageUrl);
    setPrefilled(true);
  }

  // Live quote (debounced): FX conversion, landed cost, reward suggestion, restricted check.
  useEffect(() => {
    if (!v.price || !v.deliverCityId || Number(v.price) <= 0) return;
    const id = setTimeout(() => {
      void quoteRequest({
        title: v.title, categorySlug: v.categorySlug, quantity: Number(v.quantity), price: Number(v.price), currency: v.currency,
        indiaPriceRupees: v.indiaPrice ? Number(v.indiaPrice) : null, rewardRupees: v.reward ? Number(v.reward) : 0,
        fromCountry: v.fromCountry === "ANY" ? null : v.fromCountry, deliverCityId: v.deliverCityId, neededBy: v.neededBy || null,
        estWeightKg: Number(v.weight) || 0.5, acceptsDuty: v.acceptsDuty, notes: v.notes,
      }).then((r) => r.ok && setQuote(r.data));
    }, 350);
    return () => clearTimeout(id);
  }, [v]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setFormError(null);
    start(async () => {
      const res = await settle(createRequest({
        title: v.title, productUrl: url || null, imageUrl, categorySlug: v.categorySlug, quantity: Number(v.quantity),
        price: Number(v.price), currency: v.currency, indiaPriceRupees: v.indiaPrice ? Number(v.indiaPrice) : null,
        rewardRupees: Number(v.reward), fromCountry: v.fromCountry === "ANY" ? null : v.fromCountry, deliverCityId: v.deliverCityId,
        neededBy: v.neededBy || null, estWeightKg: Number(v.weight), acceptsDuty: v.acceptsDuty, notes: v.notes,
        visibility: "public",
      }));
      if (!res.ok) {
        setErrors(res.fields ?? {});
        setFormError(res.error === "prohibited" ? null : tc("error"));
        return;
      }
      // The request is up either way. If a photo didn't make it, its page says so and offers to try again.
      const sent = await sendRequestPhotos(res.data.id, photos);
      router.push(`/requests/${res.data.id}?posted=1${sent.ok ? "" : "&photos=failed"}`);
    });
  }

  const today = todayIst();
  const prohibited = quote?.restricted.level === "prohibited";
  const reasons = (quote?.restricted.reasons ?? []).map((k) => tr(k as never)).join("; ");

  return (
    <form ref={typed} onSubmit={submit} className="duo duo-form" noValidate>
      <Case>
      {head}
      <FormSection title={t("what")}>
      <Field label={t("link")} htmlFor="url" hint={fetching ? t("fetching") : prefilled ? t("prefilled") : t("linkHint")} optionalLabel={tc("optional")}>
        <Input id="url" type="url" inputMode="url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} onBlur={() => void autofill(url)}
          onPaste={(e) => { const text = e.clipboardData.getData("text"); setTimeout(() => void autofill(text), 0); }} />
      </Field>
      <Field label={t("title")} htmlFor="title" error={errors.title ? tc("required") : undefined}>
        <Input id="title" required minLength={3} maxLength={140} placeholder={t("titlePlaceholder")} value={v.title} onChange={(e) => set("title", e.target.value)} />
      </Field>
      <PhotoPicker files={photos} onChange={setPhotos} />
      <div className="grid grid-cols-[1fr_6rem] gap-4">
        <Field label={t("category")} htmlFor="category">
          <Select id="category" value={v.categorySlug} onChange={(e) => {
            set("categorySlug", e.target.value);
            const c = categories.find((x) => x.slug === e.target.value);
            if (c && !weightTouched.current) set("weight", String(c.weight));
          }}>
            {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label={t("quantity")} htmlFor="quantity">
          <Input id="quantity" type="number" inputMode="numeric" min={1} max={10} value={v.quantity} onChange={(e) => set("quantity", e.target.value)} />
        </Field>
      </div>
      </FormSection>
      <FormSection title={t("money")}>
      <div className="grid grid-cols-[1fr_7rem] gap-4">
        <Field label={t("price")} htmlFor="price" hint={quote ? t("priceInr", { amount: formatInr(quote.priceInrPaise) }) : undefined} error={errors.price ? tc("required") : undefined}>
          <Input id="price" type="number" inputMode="decimal" min={0} step="0.01" required value={v.price} onChange={(e) => set("price", e.target.value)} />
        </Field>
        <Field label={t("currency")} htmlFor="currency">
          <Select id="currency" value={v.currency} onChange={(e) => set("currency", e.target.value)}>
            {currencies.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </Field>
      </div>
      <Field label={t("indiaPrice")} htmlFor="indiaPrice" hint={t("indiaPriceHint")} optionalLabel={tc("optional")}>
        <Input id="indiaPrice" type="number" inputMode="numeric" min={0} value={v.indiaPrice} onChange={(e) => set("indiaPrice", e.target.value)} />
      </Field>
      <Field label={t("reward")} htmlFor="reward"
        hint={quote ? t("suggested", { low: formatInr(quote.suggestion.lowPaise), high: formatInr(quote.suggestion.highPaise) }) : undefined}
        error={errors.rewardRupees ? tc("required") : undefined}>
        <Input id="reward" type="number" inputMode="numeric" min={100} step={50} required value={v.reward} onChange={(e) => set("reward", e.target.value)} />
      </Field>
      {quote?.rewardFlag === "low" ? <Alert>{t("rewardLow")}</Alert> : quote?.rewardFlag === "high" ? <Alert>{t("rewardHigh")}</Alert> : null}
      </FormSection>
      <FormSection title={t("where")}>
      <div className="grid grid-cols-2 items-end gap-4">
        <Field label={t("fromCountry")} htmlFor="fromCountry">
          <Select id="fromCountry" value={v.fromCountry} onChange={(e) => {
            set("fromCountry", e.target.value);
            const cur = countries.find((c) => c.code === e.target.value)?.currency;
            if (cur && !v.price) set("currency", cur);
          }}>
            <option value="ANY">{tc("anyCountry")}</option>
            {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label={t("deliverTo")} htmlFor="deliverTo">
          <Select id="deliverTo" required value={v.deliverCityId} onChange={(e) => set("deliverCityId", e.target.value)}>
            <option value="" disabled />
            {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
      </div>
      <div className="grid grid-cols-2 items-end gap-4">
        <Field label={t("neededBy")} htmlFor="neededBy" optionalLabel={tc("optional")}>
          <Input id="neededBy" type="date" min={today} max={addDays(today, 365)} value={v.neededBy} onChange={(e) => set("neededBy", e.target.value)} />
        </Field>
        <Field label={t("weight")} htmlFor="weight">
          <Input id="weight" type="number" inputMode="decimal" min={0.05} max={50} step={0.05} value={v.weight} onChange={(e) => { weightTouched.current = true; set("weight", e.target.value); }} />
        </Field>
      </div>
      <Checkbox checked={v.acceptsDuty} onChange={(e) => set("acceptsDuty", e.target.checked)} label={t("acceptsDuty")} />
      <Field label={t("notes")} htmlFor="notes" optionalLabel={tc("optional")}>
        <Textarea id="notes" maxLength={500} value={v.notes} onChange={(e) => set("notes", e.target.value)} />
      </Field>
      </FormSection>

      </Case>

      <aside className="flex flex-col gap-6">
        <div className="stick flex flex-col gap-6">
          <Thing name={v.title ? thingFor(v.title, v.categorySlug) : "parcel"} asked={!v.title} className="h-36 w-44 lg:h-52 lg:w-64" />
          {quote ? <LandedCostCard cost={quote.landed} /> : null}
        </div>
      </aside>

      <div className="side flex flex-col items-start gap-4">
      {prohibited ? (
        <Alert>{t("prohibited", { reason: reasons })} <Link href="/legal/prohibited-items" className="word">{tr("seeList")}</Link></Alert>
      ) : quote?.restricted.level === "restricted" ? (
        <Alert>{t("restricted", { reason: reasons })}</Alert>
      ) : null}
      <p className="text-sm text-quiet">{tt("visibility")}: {tt("vis_public")}</p>
      {formError ? <Alert>{formError}</Alert> : null}
      <Button type="submit" size="big" disabled={pending || prohibited || !v.title || !v.price || !v.reward || !v.deliverCityId}>
        {pending ? tc("saving") : t("submit")}
      </Button>
      </div>
    </form>
  );
}
