"use client";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { Link, useRouter } from "@/i18n/navigation";
import { useKeepTyped } from "@/lib/use-keep-typed";
import { settle } from "@/lib/settle";
import { completeOnboarding } from "@/server/actions/onboarding";

export function OnboardingForm({ next, initialName, locale, cities }: { next: string; initialName: string; locale: "en" | "hi"; cities: { id: string; name: string }[] }) {
  const t = useTranslations("onboarding");
  const tc = useTranslations("common");
  const router = useRouter();
  const typed = useKeepTyped<HTMLFormElement>();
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
    setError(null);
    start(async () => {
      const res = await settle(completeOnboarding(
        { displayName: name, homeCityId: city, locale: lang, consentAccount: consent as true, consentEmail: email, consentWhatsapp: wa },
        navigator.userAgent,
      ));
      if (!res.ok) {
        setError(tc("error"));
        return;
      }
      router.replace(next, { locale: lang });
      router.refresh();
    });
  }

  return (
    <form ref={typed} onSubmit={step === 3 ? finish : (e) => { e.preventDefault(); setStep(step + 1); }} className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="belt mt-1" aria-hidden><span style={{ width: `calc(${(step / 3) * 100}% - 0.75rem)` }} /></div>
        <p className="text-quiet">{t("step", { current: step, total: 3 })}</p>
      </div>
      {step === 1 ? (
        <>
          <h1 className="title">{t("nameTitle")}</h1>
          <Field label={t("nameLabel")} htmlFor="name">
            <Input id="name" autoComplete="name" required minLength={2} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </Field>
          <Button type="submit" size="big" className="self-start" disabled={name.trim().length < 2}>{tc("next")}</Button>
        </>
      ) : null}
      {step === 2 ? (
        <>
          <h1 className="title">{t("cityTitle")}</h1>
          <Field label={t("cityLabel")} htmlFor="city">
            <Select id="city" required value={city} onChange={(e) => setCity(e.target.value)}>
              <option value="" disabled />
              {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <div className="acts">
            <Button variant="word" onClick={() => setStep(1)}>{tc("back")}</Button>
            <Button type="submit" size="big" disabled={!city}>{tc("next")}</Button>
          </div>
        </>
      ) : null}
      {step === 3 ? (
        <>
          <h1 className="title">{t("langTitle")}</h1>
          <Field label={t("langLabel")} htmlFor="lang">
            <Select id="lang" value={lang} onChange={(e) => setLang(e.target.value === "hi" ? "hi" : "en")}>
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
            </Select>
          </Field>
          <div className="flex flex-col">
            <Checkbox name="consentAccount" checked={consent} onChange={(e) => setConsent(e.target.checked)} required
              label={t("consentAccount")} />
            <Link href="/legal/privacy" target="_blank" className="word ml-10 self-start">{t("readPolicy")}</Link>
            <Checkbox name="consentEmail" checked={email} onChange={(e) => setEmail(e.target.checked)} label={t("consentEmail")} />
            <Checkbox name="consentWhatsapp" checked={wa} onChange={(e) => setWa(e.target.checked)} label={t("consentWhatsapp")} />
          </div>
          {error ? <Alert>{error}</Alert> : null}
          <div className="acts">
            <Button variant="word" onClick={() => setStep(2)}>{tc("back")}</Button>
            <Button type="submit" size="big" disabled={!consent || pending}>{pending ? tc("saving") : t("finish")}</Button>
          </div>
        </>
      ) : null}
    </form>
  );
}
