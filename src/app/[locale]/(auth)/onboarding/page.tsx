import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getViewer } from "@/server/auth";
import { keepInvite, returnTo } from "@/lib/return-to";
import { getReference } from "@/server/reference";
import { OnboardingForm } from "./onboarding-form";

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const viewer = await getViewer();
  const locale = await getLocale();
  if (!viewer) return redirect({ href: keepInvite("/sign-in", next), locale });
  if (viewer.profile.onboarded_at) return redirect({ href: returnTo(next), locale });
  const ref = await getReference();
  const t = await getTranslations("categories");
  void t;
  return (
    <OnboardingForm
      next={returnTo(next)}
      initialName={viewer.profile.display_name}
      locale={locale === "hi" ? "hi" : "en"}
      cities={ref.metros.map((c) => ({ id: c.id, name: c.name }))}
    />
  );
}
