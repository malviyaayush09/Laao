import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getViewer } from "@/server/auth";
import { getReference } from "@/server/reference";
import { OnboardingForm } from "./onboarding-form";

export default async function OnboardingPage() {
  const viewer = await getViewer();
  const locale = await getLocale();
  if (!viewer) return redirect({ href: "/sign-in", locale });
  if (viewer.profile.onboarded_at) return redirect({ href: "/", locale });
  const ref = await getReference();
  const t = await getTranslations("categories");
  void t;
  return (
    <OnboardingForm
      initialName={viewer.profile.display_name}
      locale={locale === "hi" ? "hi" : "en"}
      cities={ref.metros.map((c) => ({ id: c.id, name: c.name }))}
    />
  );
}
