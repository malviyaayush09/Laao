import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getViewer } from "@/server/auth";
import { SignInForm } from "./sign-in-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth");
  return { title: t("title") };
}

export default async function SignInPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const viewer = await getViewer();
  if (viewer) redirect({ href: viewer.profile.onboarded_at ? "/" : "/onboarding", locale });
  const t = await getTranslations("auth");
  return (
    <>
      <h1 className="text-3xl">{t("title")}</h1>
      <p className="mt-2 text-muted">{t("subtitle")}</p>
      <SignInForm phoneEnabled={process.env.NEXT_PUBLIC_AUTH_PHONE_ENABLED === "true"} />
    </>
  );
}
