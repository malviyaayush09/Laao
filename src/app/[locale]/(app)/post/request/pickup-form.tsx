"use client";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { Case } from "@/components/laao/case";
import { ItemList } from "@/components/laao/item-list";
import { Thing } from "@/components/laao/thing";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Checkbox, Field, FormSection, Input, Select, Textarea } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { addDays, todayIst } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import { thingFor } from "@/lib/things";
import { useKeepTyped } from "@/lib/use-keep-typed";
import { createPickupRequest } from "@/server/actions/pickup";
import { quoteRequest } from "@/server/actions/requests";
import { PICKUP_MAX_ITEMS, PICKUP_MAX_PAISE } from "@/server/pickup/rules";

interface Props {
  head: ReactNode;
  origins: { country: string; cities: { id: string; name: string }[] }[];
  cities: { id: string; name: string }[];
  categories: { slug: string; name: string; weight: number }[];
  defaultCity: string;
}
interface Row { key: number; name: string; quantity: string; value: string }

export function PickupForm({ head, origins, cities, categories, defaultCity }: Props) {
  const t = useTranslations("pickup");
  const tr = useTranslations("request");
  const tc = useTranslations("common");
  const tx = useTranslations("restricted");
  const router = useRouter();
  const typed = useKeepTyped<HTMLFormElement>();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(categories[0]?.slug ?? "electronics");
  const [rows, setRows] = useState<Row[]>([{ key: 0, name: "", quantity: "1", value: "" }]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState(defaultCity);
  const [weight, setWeight] = useState(String(categories[0]?.weight ?? 0.5));
  const [neededBy, setNeededBy] = useState("");
  const [reward, setReward] = useState("");
  const [duty, setDuty] = useState(false);
  const [notes, setNotes] = useState("");
  const [promise, setPromise] = useState(false);
  const [hint, setHint] = useState<{ low: number; high: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const total = rows.reduce((s, r) => s + (Number(r.value) || 0) * (Number(r.quantity) || 1), 0) * 100;
  const over = total > PICKUP_MAX_PAISE;
  const listed = rows.every((r) => r.name.trim().length >= 2 && Number(r.value) > 0);
  const change = (key: number, patch: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  // Reward suggestion from the declared value, weight and deadline.
  useEffect(() => {
    if (total <= 0 || over || !to) return;
    const id = setTimeout(() => {
      void quoteRequest({
        title: "", categorySlug: category, quantity: 1, price: total / 100, currency: "INR", indiaPriceRupees: null, rewardRupees: 0, fromCountry: null,
        deliverCityId: to, neededBy: neededBy || null, estWeightKg: Number(weight) || 0.5, acceptsDuty: false, notes: "",
      }).then((r) => r.ok && setHint({ low: r.data.suggestion.lowPaise, high: r.data.suggestion.highPaise })).catch(() => {});
    }, 400);
    return () => clearTimeout(id);
  }, [total, over, to, neededBy, weight, category]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      try {
        const res = await createPickupRequest({
          title, categorySlug: category, items: rows.map((r) => ({ name: r.name, quantity: Number(r.quantity) || 1, valueRupees: Number(r.value) })),
          pickupCityId: from, deliverCityId: to, neededBy: neededBy || null, estWeightKg: Number(weight), rewardRupees: Number(reward), acceptsDuty: duty, notes,
        });
        if (res.ok) {
          router.push(`/requests/${res.data.id}?posted=1`);
          return;
        }
        setError(
          res.error === "prohibited" ? t("refusedItem", { reason: (res.fields?.title ?? "").split(",").map((k) => (tx.has(k as never) ? tx(k as never) : k)).join("; ") })
          : res.error === "no_circle" ? t("needCircle") : res.error === "pickup_over_cap" ? t("overCap", { max: formatInr(PICKUP_MAX_PAISE) }) : tc("error"),
        );
      } catch {
        setError(tc("error"));
      }
    });
  }

  const today = todayIst();
  return (
    <form ref={typed} onSubmit={submit} className="duo duo-form" noValidate>
      <Case>
      {head}
      <FormSection title={t("whatTitle")}>
        <Field label={t("titleLabel")} htmlFor="title"><Input id="title" required minLength={3} maxLength={140} placeholder={t("titlePlaceholder")} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label={tr("category")} htmlFor="category" hint={t("categoryHint")}>
          <Select id="category" value={category} onChange={(e) => { setCategory(e.target.value); const c = categories.find((x) => x.slug === e.target.value); if (c) setWeight(String(c.weight)); }}>
            {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </Select>
        </Field>
        <div role="group" aria-labelledby="list-l" className="flex flex-col gap-3">
          <div>
            <p id="list-l" className="font-semibold">{t("listLabel")}</p>
            <p className="text-sm text-quiet">{t("listHint")}</p>
          </div>
          {rows.map((r, i) => (
            <div key={r.key} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-2">
              <Input className="col-span-2" aria-label={t("itemName", { n: i + 1 })} placeholder={t("itemPlaceholder")} maxLength={120} value={r.name} onChange={(e) => change(r.key, { name: e.target.value })} />
              <label className="flex flex-col gap-1 text-sm text-quiet">{t("qtyLabel")}<Input aria-label={t("itemQty", { n: i + 1 })} type="number" inputMode="numeric" min={1} max={10} value={r.quantity} onChange={(e) => change(r.key, { quantity: e.target.value })} /></label>
              <label className="flex flex-col gap-1 text-sm text-quiet">{t("valueLabel")}<Input aria-label={t("itemValue", { n: i + 1 })} type="number" inputMode="numeric" min={1} value={r.value} onChange={(e) => change(r.key, { value: e.target.value })} /></label>
              {rows.length > 1 ? <Button variant="alarm" className="col-span-2 justify-self-start" onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}>{t("remove", { n: i + 1 })}</Button> : null}
            </div>
          ))}
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">
            {rows.length < PICKUP_MAX_ITEMS ? <Button variant="secondary" onClick={() => setRows((all) => [...all, { key: Math.max(...all.map((x) => x.key)) + 1, name: "", quantity: "1", value: "" }])}>{t("addItem")}</Button> : <span />}
            {total > 0 ? <p className={`pay ${over ? "text-alarm" : ""}`}>{t("total", { amount: formatInr(total) })}</p> : null}
          </div>
          {over ? <Alert>{t("overCap", { max: formatInr(PICKUP_MAX_PAISE) })}</Alert> : null}
        </div>
        <Field label={t("weight")} htmlFor="weight"><Input id="weight" type="number" inputMode="decimal" min={0.05} max={50} step={0.05} value={weight} onChange={(e) => setWeight(e.target.value)} /></Field>
      </FormSection>

      <FormSection title={tr("where")}>
        <Field label={t("from")} htmlFor="pickupCity" hint={t("fromHint")}>
          <Select id="pickupCity" required value={from} onChange={(e) => setFrom(e.target.value)}>
            <option value="" disabled>{t("chooseCity")}</option>
            {origins.map((o) => <optgroup key={o.country} label={o.country}>{o.cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>)}
          </Select>
        </Field>
        <div className="grid grid-cols-2 items-end gap-4">
          <Field label={tr("deliverTo")} htmlFor="deliverTo">
            <Select id="deliverTo" required value={to} onChange={(e) => setTo(e.target.value)}><option value="" disabled />{cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          </Field>
          <Field label={tr("factNeeded")} htmlFor="neededBy" optionalLabel={tc("optional")}><Input id="neededBy" type="date" min={today} max={addDays(today, 365)} value={neededBy} onChange={(e) => setNeededBy(e.target.value)} /></Field>
        </div>
      </FormSection>

      <FormSection title={t("rewardTitle")}>
        <Field label={tr("reward")} htmlFor="reward" hint={hint ? tr("suggested", { low: formatInr(hint.low), high: formatInr(hint.high) }) : t("rewardHint")}>
          <Input id="reward" type="number" inputMode="numeric" min={100} step={50} required value={reward} onChange={(e) => setReward(e.target.value)} />
        </Field>
        <Checkbox checked={duty} onChange={(e) => setDuty(e.target.checked)} label={tr("acceptsDuty")} />
        <Field label={tr("notes")} htmlFor="notes" optionalLabel={tc("optional")}><Textarea id="notes" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </FormSection>

      </Case>

      <aside>
        <div className="stick flex flex-col gap-6">
          <Thing name={title ? thingFor(title, category) : "parcel"} asked={!title} className="h-36 w-44 lg:h-52 lg:w-64" />
          {total > 0 ? (
            <section className="paper receipt"><h2 className="head mb-3">{t("insideTitle")}</h2>
              <ItemList totalLabel={t("declared")} items={rows.filter((r) => r.name && Number(r.value) > 0).map((r) => ({ id: String(r.key), name: r.name, quantity: Number(r.quantity) || 1, valuePaise: Number(r.value) * 100 }))} />
            </section>
          ) : null}
        </div>
      </aside>

      <div className="side flex flex-col items-start gap-4">
      <div>
        <Checkbox id="promise" checked={promise} onChange={(e) => setPromise(e.target.checked)} label={t("promise")} />
      </div>
      {error ? <Alert>{error}</Alert> : null}
      <Button type="submit" size="big" disabled={pending || !promise || over || !listed || title.trim().length < 3 || !from || !to || !(Number(reward) >= 100)}>{pending ? tc("saving") : tr("submit")}</Button>
      </div>
    </form>
  );
}
