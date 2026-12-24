"use client";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { Link, useRouter } from "@/i18n/navigation";
import { completeOnboarding } from "@/server/actions/onboarding";

export function OnboardingForm({ initialName, locale, cities }: { initialName: string; locale: "en" | "hi"; cities: { id: string; name: string }[] }) {
  const t = useTranslations("onboarding");
  const tc = useTranslations("common");
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [name, setName] = useState(initialName);
  const [city, setCity] = useState("");
  const [lang, setLang] = useState<"en" | "hi">(locale);
  const [consent, setConsent] = useState(false);
  const [email, setEmail] = useState(true);
  const [wa, setWa] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function finish(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await completeOnboarding(
        { displayName: name, homeCityId: city, locale: lang, consentAccount: consent as true, consentEmail: email, consentWhatsapp: wa },
        navigator.userAgent,
      );
      if (!res.ok) {
        setError(tc("error"));
        return;
      }
      router.replace("/", { locale: lang });
      router.refresh();
    });
  }

  return (
    <form onSubmit={step === 3 ? finish : (e) => { e.preventDefault(); setStep(step + 1); }} className="flex flex-col gap-6">
      <p className="text-sm font-extrabold text-muted">{t("step", { current: step, total: 3 })}</p>
      <div className="route-line" aria-hidden style={{ width: `${(step / 3) * 100}%` }} />
      {step === 1 ? (
        <>
          <h1 className="text-3xl">{t("nameTitle")}</h1>
          <Field label={t("nameLabel")} htmlFor="name">
            <Input id="name" autoComplete="name" required minLength={2} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </Field>
          <Button type="submit" size="full" disabled={name.trim().length < 2}>{tc("next")}</Button>
        </>
      ) : null}
      {step === 2 ? (
        <>
          <h1 className="text-3xl">{t("cityTitle")}</h1>
          <Field label={t("cityLabel")} htmlFor="city">
            <Select id="city" required value={city} onChange={(e) => setCity(e.target.value)}>
              <option value="" disabled>—</option>
              {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => setStep(1)}>{tc("back")}</Button>
            <Button type="submit" className="flex-1" disabled={!city}>{tc("next")}</Button>
          </div>
        </>
      ) : null}
      {step === 3 ? (
        <>
          <h1 className="text-3xl">{t("langTitle")}</h1>
          <Field label={t("langLabel")} htmlFor="lang">
            <Select id="lang" value={lang} onChange={(e) => setLang(e.target.value === "hi" ? "hi" : "en")}>
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
            </Select>
          </Field>
          <div className="flex flex-col">
            <Checkbox name="consentAccount" checked={consent} onChange={(e) => setConsent(e.target.checked)} required
              label={<>{t("consentAccount")} <Link href="/legal/privacy" className="underline">↗</Link></>} />
            <Checkbox name="consentEmail" checked={email} onChange={(e) => setEmail(e.target.checked)} label={t("consentEmail")} />
            <Checkbox name="consentWhatsapp" checked={wa} onChange={(e) => setWa(e.target.checked)} label={t("consentWhatsapp")} />
          </div>
          {error ? <Alert>{error}</Alert> : null}
          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => setStep(2)}>{tc("back")}</Button>
            <Button type="submit" className="flex-1" disabled={!consent || pending}>{pending ? tc("saving") : t("finish")}</Button>
          </div>
        </>
      ) : null}
    </form>
  );
}
