import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { inviteCode, keepInvite, returnTo } from "@/lib/return-to";
import { getViewer } from "@/server/auth";
import { circleByInvite } from "@/server/circles/service";
import { googleEnabled } from "@/server/google";
import { SignInForm } from "./sign-in-form";

type Search = Promise<{ next?: string; error?: string }>;

/** Someone who opened an invite link sees which circle it's for. */
async function heading(searchParams: Search): Promise<{ title: string; subtitle: string }> {
  const code = inviteCode((await searchParams).next);
  const [t, tc] = await Promise.all([getTranslations("auth"), getTranslations("circles")]);
  const circle = code ? await circleByInvite(code) : null;
  return circle ? { title: tc("signInTitle", { name: circle.name }), subtitle: tc("signInHint") } : { title: t("title"), subtitle: t("subtitle") };
}

export async function generateMetadata({ searchParams }: { searchParams: Search }): Promise<Metadata> {
  return { title: (await heading(searchParams)).title };
}

export default async function SignInPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Search }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [viewer, { next, error }] = await Promise.all([getViewer(), searchParams]);
  if (viewer) redirect({ href: viewer.profile.onboarded_at ? returnTo(next) : keepInvite("/onboarding", next), locale });
  const { title, subtitle } = await heading(searchParams);
  return (
    <>
      <h1 className="break-words text-2xl">{title}</h1>
      <p className="mt-2 text-muted">{subtitle}</p>
      <SignInForm phoneEnabled={process.env.NEXT_PUBLIC_AUTH_PHONE_ENABLED === "true"} googleEnabled={googleEnabled()} googleFailed={error === "google"} next={next} />
    </>
  );
}
