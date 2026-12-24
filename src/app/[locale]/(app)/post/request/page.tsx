import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireViewer } from "@/server/auth";
import { getReference } from "@/server/reference";
import { RequestForm } from "./request-form";

export default async function PostRequestPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const viewer = await requireViewer();
  const [ref, t, tc] = await Promise.all([getReference(), getTranslations("request"), getTranslations("categories")]);
  const currencies = [...new Set(ref.originCountries.map((c) => c.currency))].sort();
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl">{t("formTitle")}</h1>
      <RequestForm
        countries={ref.originCountries.map((c) => ({ code: c.code, name: c.name, currency: c.currency }))}
        currencies={currencies}
        cities={ref.metros.map((c) => ({ id: c.id, name: c.name }))}
        categories={ref.categories.map((c) => ({ slug: c.slug, name: tc(c.slug as never), weight: Number(c.default_weight_kg) }))}
        defaultCity={viewer.profile.home_city_id ?? ""}
      />
    </div>
  );
}
