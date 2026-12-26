import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/laao/cards";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { requireViewer } from "@/server/auth";
import { userClient } from "@/server/db/clients";
import { serverEnv } from "@/server/env";
import { PICKUP_CATEGORIES } from "@/server/pickup/rules";
import { getReference } from "@/server/reference";
import { PickupForm } from "./pickup-form";
import { RequestForm } from "./request-form";

export default async function PostRequestPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ kind?: string }> }) {
  setRequestLocale((await params).locale);
  const viewer = await requireViewer();
  const enabled = serverEnv().PICKUPS_ENABLED === "true";
  const pickup = enabled && (await searchParams).kind === "pickup";
  const [ref, t, tp, tc] = await Promise.all([getReference(), getTranslations("request"), getTranslations("pickup"), getTranslations("categories")]);
  const cities = ref.metros.map((c) => ({ id: c.id, name: c.name }));
  const categories = ref.categories.map((c) => ({ slug: c.slug, name: tc(c.slug as never), weight: Number(c.default_weight_kg) }));
  const inCircle = pickup ? ((await (await userClient()).from("circle_members").select("circle_id", { count: "exact", head: true }).eq("user_id", viewer.id)).count ?? 0) > 0 : true;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl">{t("formTitle")}</h1>
      {enabled ? (
        <nav aria-label={tp("question")} className="flex flex-col gap-2">
          <p className="text-base font-extrabold">{tp("question")}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {([["/post/request", !pickup, tp("no"), tp("noHint")], ["/post/request?kind=pickup", pickup, tp("yes"), tp("yesHint")]] as const).map(([href, on, label, hint]) => (
              <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`flex min-h-16 flex-col justify-center rounded-xl px-4 py-3 ${on ? "bg-surface ring-2 ring-fg" : "ring-1 ring-control hover:ring-fg"}`}>
                <span className="font-semibold leading-snug">{label}</span><span className="text-xs text-muted">{hint}</span>
              </Link>
            ))}
          </div>
        </nav>
      ) : null}
      {!pickup ? (
        <RequestForm
          countries={ref.originCountries.map((c) => ({ code: c.code, name: c.name, currency: c.currency }))}
          currencies={[...new Set(ref.originCountries.map((c) => c.currency))].sort()}
          cities={cities} categories={categories} defaultCity={viewer.profile.home_city_id ?? ""}
        />
      ) : !inCircle ? (
        <EmptyState action={<Link href="/circles" className={buttonVariants({ variant: "ink" })}>{tp("seeCircles")}</Link>}>{tp("needCircle")}</EmptyState>
      ) : (
        <PickupForm
          origins={ref.originCountries.map((c) => ({ country: c.name, cities: ref.originMetros.filter((m) => m.country_code === c.code).map((m) => ({ id: m.id, name: m.name })) })).filter((o) => o.cities.length)}
          cities={cities} categories={categories.filter((c) => PICKUP_CATEGORIES.includes(c.slug))} defaultCity={viewer.profile.home_city_id ?? ""}
        />
      )}
    </div>
  );
}
