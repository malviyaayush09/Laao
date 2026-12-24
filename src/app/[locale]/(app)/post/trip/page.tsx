import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireViewer } from "@/server/auth";
import { getReference } from "@/server/reference";
import { TripForm } from "./trip-form";

export default async function PostTripPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const viewer = await requireViewer();
  const [ref, t, tc] = await Promise.all([getReference(), getTranslations("trip"), getTranslations("categories")]);
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl">{t("formTitle")}</h1>
      <TripForm
        countries={ref.originCountries.map((c) => ({ code: c.code, name: c.name }))}
        cities={ref.metros.map((c) => ({ id: c.id, name: c.name }))}
        categories={ref.categories.map((c) => ({ slug: c.slug, name: tc(c.slug as never) }))}
        defaultCity={viewer.profile.home_city_id ?? ""}
      />
    </div>
  );
}
