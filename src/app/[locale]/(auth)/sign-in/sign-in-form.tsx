"use client";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { GoogleIcon } from "@/components/laao/google-icon";
import { Button, buttonVariants } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { inviteCode, keepInvite, returnTo } from "@/lib/return-to";
import { useKeepTyped } from "@/lib/use-keep-typed";
import { settle } from "@/lib/settle";
import { sendEmailCode, sendPhoneCode, verifyEmailCode, verifyPhoneCode } from "@/server/actions/auth";

type Mode = "email" | "phone";

export function SignInForm({ phoneEnabled, googleEnabled, googleFailed, next }: { phoneEnabled: boolean; googleEnabled: boolean; googleFailed: boolean; next?: string }) {
  const t = useTranslations("auth");
  const router = useRouter();
  const typed = useKeepTyped<HTMLDivElement>();
  const [mode, setMode] = useState<Mode>(phoneEnabled ? "phone" : "email");
  const [target, setTarget] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const tc = useTranslations("common");
  const errorText = (code: string) =>
    code === "rate_limited" ? t("tooMany") : code === "network" ? tc("error") : code === "phone_disabled" ? t("phoneDisabled") : code === "invalid_code" || code === "invalid_input" ? t("invalidCode") : t("sendFailed");

  function send(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = mode === "email" ? await settle(sendEmailCode({ email: target })) : await settle(sendPhoneCode({ phone: target }));
      if (res.ok) setSent(true);
      else setError(errorText(res.error));
    });
  }

  function verify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = mode === "email" ? await settle(verifyEmailCode({ email: target, code })) : await settle(verifyPhoneCode({ phone: target, code }));
      if (!res.ok) {
        setError(errorText(res.error));
        return;
      }
      router.replace(res.data.onboarded ? returnTo(next) : keepInvite("/onboarding", next));
      router.refresh();
    });
  }

  return (
    <div ref={typed} className="mt-8 flex flex-col gap-5">
      {!sent ? (
        <>
          {googleFailed && !error ? <Alert>{t("googleFailed")}</Alert> : null}
          {googleEnabled ? (
            <>
              {/* A plain link: it leaves the app, and must work before the page is ready. */}
              <a href={`/api/auth/google${inviteCode(next) ? `?next=${encodeURIComponent(returnTo(next))}` : ""}`} className={cn(buttonVariants({ variant: "secondary", size: "full" }), "gap-3 bg-surface ring-1 ring-control hover:bg-surface hover:ring-fg")}>
                <GoogleIcon />{t("google")}
              </a>
              <p className="flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">{t("or")}</p>
            </>
          ) : null}
          {phoneEnabled ? (
            <div role="tablist" className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1">
              {(["phone", "email"] as const).map((m) => (
                <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setTarget(""); }}
                  className={`min-h-11 rounded-lg font-extrabold ${mode === m ? "bg-surface shadow" : "text-muted"}`}>
                  {m === "phone" ? t("phoneTab") : t("emailTab")}
                </button>
              ))}
            </div>
          ) : null}
          <form onSubmit={send} className="flex flex-col gap-4" noValidate>
            {mode === "email" ? (
              <Field label={t("emailLabel")} htmlFor="email">
                <Input id="email" name="email" type="email" inputMode="email" autoComplete="email" required value={target} onChange={(e) => setTarget(e.target.value)} />
              </Field>
            ) : (
              <Field label={t("phoneLabel")} htmlFor="phone" hint={t("phoneHint")}>
                <Input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 98450 12345" required value={target} onChange={(e) => setTarget(e.target.value.replace(/[\s-]/g, ""))} />
              </Field>
            )}
            {error ? <Alert>{error}</Alert> : null}
            <Button type="submit" size="full" disabled={pending || target.length < 5}>{pending ? t("sending") : t("sendCode")}</Button>
          </form>
        </>
      ) : (
        <form onSubmit={verify} className="flex flex-col gap-4" noValidate>
          <p className="text-[15px]">{t("codeSentTo", { target })}</p>
          <Field label={t("codeLabel")} htmlFor="code">
            <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6,10}" maxLength={10} required
              className="text-lg font-extrabold tabular-nums tracking-[0.16em]" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus />
          </Field>
          {error ? <Alert>{error}</Alert> : null}
          <Button type="submit" size="full" disabled={pending || code.length < 6}>{pending ? t("verifying") : t("verify")}</Button>
          <Button variant="ghost" className="self-start" onClick={() => { setSent(false); setCode(""); setError(null); }}>{t("changeTarget")}</Button>
        </form>
      )}
      <p className="text-xs text-muted">
        <Link href="/legal/terms" className="underline decoration-control underline-offset-4">{t("consent")}</Link>
      </p>
    </div>
  );
}
