import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/laao/cards";
import { Case } from "@/components/laao/case";
import { Thing } from "@/components/laao/thing";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { requireViewer } from "@/server/auth";
import { openCircleIds } from "@/server/circles/service";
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
  const inCircle = pickup ? (await openCircleIds(await userClient(), viewer.id)).length > 0 : true;
  // Two ways to ask, chosen at the top of the open bag.
  const head = (
    <>
      <h1 className="title mb-7">{t("formTitle")}</h1>
      {enabled ? (
        <nav aria-label={tp("question")} className="mb-8">
          <p className="mb-2 font-semibold">{tp("question")}</p>
          <div className="grid gap-x-8 sm:grid-cols-2">
            {([["/post/request", !pickup, tp("no"), tp("noHint")], ["/post/request?kind=pickup", pickup, tp("yes"), tp("yesHint")]] as const).map(([href, on, label, hint]) => (
              <Link key={href} href={href} aria-current={on ? "page" : undefined} className="choice"><span className="name block">{label}</span><span className="block text-sm text-quiet">{hint}</span></Link>
            ))}
          </div>
        </nav>
      ) : null}
    </>
  );
  if (!pickup) {
    return (
      <RequestForm head={head}
        countries={ref.originCountries.map((c) => ({ code: c.code, name: c.name, currency: c.currency }))}
        currencies={[...new Set(ref.originCountries.map((c) => c.currency))].sort()}
        cities={cities} categories={categories} defaultCity={viewer.profile.home_city_id ?? ""}
      />
    );
  }
  if (!inCircle) return <div className="solo"><Case>{head}<EmptyState art={<Thing name="parcel" asked />} action={<Link href="/circles" className={buttonVariants()}>{tp("seeCircles")}</Link>}>{tp("needCircle")}</EmptyState></Case></div>;
  return (
    <PickupForm head={head}
      origins={ref.originCountries.map((c) => ({ country: c.name, cities: ref.originMetros.filter((m) => m.country_code === c.code).map((m) => ({ id: m.id, name: m.name })) })).filter((o) => o.cities.length)}
      cities={cities} categories={categories.filter((c) => PICKUP_CATEGORIES.includes(c.slug))} defaultCity={viewer.profile.home_city_id ?? ""}
    />
  );
}
