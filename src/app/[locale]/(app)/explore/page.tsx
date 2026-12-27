import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState, RequestCard, TripCard } from "@/components/laao/cards";
import { Case } from "@/components/laao/case";
import { Suitcase, Thing } from "@/components/laao/thing";
import { buttonVariants } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Link } from "@/i18n/navigation";
import { isIsoDate, todayIst } from "@/lib/dates";
import { requireViewer } from "@/server/auth";
import { userClient } from "@/server/db/clients";
import { profilesById, requestCard, tripCard } from "@/server/queries";
import { getReference } from "@/server/reference";
import { SaveSearch, SavedSearchList } from "./save-search";

type SP = { tab?: string; from?: string; to?: string; dateFrom?: string; dateTo?: string; category?: string; minReward?: string; sort?: string };

export default async function ExplorePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SP> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const viewer = await requireViewer();
  const sp = await searchParams;
  const tab = sp.tab === "requests" ? "requests" : "trips";
  const [t, th, tcat, tc, ref] = await Promise.all([getTranslations("explore"), getTranslations("home"), getTranslations("categories"), getTranslations("common"), getReference()]);
  const db = await userClient();
  const from = /^[A-Z]{2}$/.test(sp.from ?? "") ? sp.from : undefined;
  const to = /^[a-z0-9-]+$/.test(sp.to ?? "") ? sp.to : undefined;
  const metroCities = to ? ref.cities.filter((c) => c.metro_id === (ref.cityById.get(to)?.metro_id ?? to)).map((c) => c.id) : null;
  const dateFrom = sp.dateFrom && isIsoDate(sp.dateFrom) ? sp.dateFrom : undefined;
  const dateTo = sp.dateTo && isIsoDate(sp.dateTo) ? sp.dateTo : undefined;
  const category = /^[a-z_]+$/.test(sp.category ?? "") ? sp.category : undefined;
  const minReward = Number(sp.minReward) > 0 ? Math.floor(Number(sp.minReward)) : undefined;
  const sort = ["score", "reward", "date"].includes(sp.sort ?? "") ? sp.sort : "date";

  let trips: Awaited<ReturnType<typeof tripCard>>[] = [];
  let requests: Awaited<ReturnType<typeof requestCard>>[] = [];
  if (tab === "trips") {
    let q = db.from("trips").select("*").eq("status", "open").gte("arrival_date", dateFrom ?? todayIst());
    if (from) q = q.eq("from_country", from);
    if (metroCities) q = q.in("to_city_id", metroCities);
    if (dateTo) q = q.lte("arrival_date", dateTo);
    if (category) q = q.or(`categories.cs.{${category}},categories.eq.{}`);
    q = sort === "reward" ? q.order("max_item_value_paise", { ascending: false }) : q.order("arrival_date");
    const { data } = await q.limit(50);
    const people = await profilesById((data ?? []).map((x) => x.traveller_id));
    trips = (data ?? []).map((x) => tripCard(x, ref, people));
  } else {
    let q = db.from("requests").select("*").eq("status", "open");
    if (from) q = q.or(`from_country.eq.${from},from_country.is.null`);
    if (metroCities) q = q.in("deliver_city_id", metroCities);
    if (dateFrom) q = q.or(`needed_by.is.null,needed_by.gte.${dateFrom}`);
    if (dateTo) q = q.lte("needed_by", dateTo);
    if (category) q = q.eq("category_slug", category);
    if (minReward) q = q.gte("reward_paise", minReward * 100);
    q = sort === "reward" ? q.order("reward_paise", { ascending: false }) : sort === "date" ? q.order("needed_by", { nullsFirst: false }) : q.order("created_at", { ascending: false });
    const { data } = await q.limit(50);
    const people = await profilesById((data ?? []).map((x) => x.requester_id));
    requests = (data ?? []).map((x) => requestCard(x, ref, people));
  }
  if (sort === "score") {
    // Best match first: posts that match one of the viewer's own posts.
    const { data: m } = await db.from("matches").select("trip_id, request_id, score").eq("is_stale", false).order("score", { ascending: false }).limit(200);
    const score = new Map<string, number>();
    for (const x of m ?? []) {
      const k = tab === "trips" ? x.trip_id : x.request_id;
      score.set(k, Math.max(score.get(k) ?? 0, x.score));
    }
    trips.sort((a, b) => (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0));
    requests.sort((a, b) => (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0));
  }
  const { data: searches } = await db.from("saved_searches").select("id, kind, label").eq("user_id", viewer.id).order("created_at", { ascending: false });
  const count = tab === "trips" ? trips.length : requests.length;
  const filters = { from, to, dateFrom, dateTo, category, minReward };
  const qs = (o: Record<string, string | undefined>) => new URLSearchParams(Object.entries({ ...sp, ...o }).filter((e): e is [string, string] => Boolean(e[1]))).toString();

  const activeFilters = [from, to, dateFrom, dateTo, category, minReward].filter(Boolean).length;
  const field = "flex min-w-0 flex-col gap-1.5 font-semibold leading-snug";
  return (
    <>
      <h1 className="sr-only">{t("title")}</h1>
      <div className="duo duo-left">
        <Case className="stick" inner="flex flex-col gap-5">
          <nav className="flex flex-wrap items-baseline gap-x-6" aria-label={t("title")}>
            {(["trips", "requests"] as const).map((k) => (
              <Link key={k} href={`/explore?${qs({ tab: k })}`} aria-current={tab === k ? "page" : undefined} className={`head pick ${tab === k ? "" : "text-quiet"}`}>
                {k === "trips" ? t("tripsTab") : t("requestsTab")}
              </Link>
            ))}
          </nav>
          <form method="get" className="flex flex-col gap-4">
            <input type="hidden" name="tab" value={tab} />
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-1">
              <label className={field}>{t("from")}
                <Select name="from" defaultValue={from ?? ""}><option value="">{t("any")}</option>{ref.originCountries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</Select>
              </label>
              <label className={field}>{t("to")}
                <Select name="to" defaultValue={to ?? ""}><option value="">{t("any")}</option>{ref.metros.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
              </label>
            </div>
            <details open={Boolean(dateFrom || dateTo || category || minReward)}>
              <summary className="word">{t("filters")}{activeFilters ? ` (${activeFilters})` : ""}</summary>
              <div className="grid grid-cols-2 gap-4 pt-3">
                <label className={field}>{t("dateFrom")}<Input type="date" name="dateFrom" defaultValue={dateFrom} /></label>
                <label className={field}>{t("dateTo")}<Input type="date" name="dateTo" defaultValue={dateTo} /></label>
                <label className={field}>{t("category")}
                  <Select name="category" defaultValue={category ?? ""}><option value="">{t("any")}</option>{ref.categories.map((c) => <option key={c.slug} value={c.slug}>{tcat(c.slug as never)}</option>)}</Select>
                </label>
                <label className={field}>{t("sort")}
                  <Select name="sort" defaultValue={sort}><option value="date">{t("sortDate")}</option><option value="score">{t("sortScore")}</option><option value="reward">{t("sortReward")}</option></Select>
                </label>
                {tab === "requests" ? <label className={`${field} col-span-2`}>{t("minReward")}<Input type="number" inputMode="numeric" name="minReward" min={0} step={100} defaultValue={minReward} /></label> : null}
              </div>
            </details>
            <button type="submit" className={buttonVariants({ className: "self-start" })}>{t("apply")}</button>
          </form>
        </Case>
        <div className="side">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6">
            <p className="head" aria-live="polite">{t("results", { count })}</p>
            <SaveSearch kind={tab} filters={filters} label={[from ? ref.countries.find((c) => c.code === from)?.name : tc("anyCountry"), to ? ref.cityById.get(to)?.name : null].filter(Boolean).join(" – ") + (dateTo ? `, ≤ ${dateTo}` : "")} />
          </div>
          {count === 0 ? (
            <EmptyState art={tab === "trips" ? <Suitcase id="empty" kg={8} /> : <Thing name="parcel" asked />} action={<Link href={tab === "trips" ? "/post/request" : "/post/trip"} className={buttonVariants()}>{tab === "trips" ? th("postRequest") : th("postTrip")}</Link>}>
              {tab === "trips" ? t("emptyTrips") : t("emptyRequests")}
            </EmptyState>
          ) : <div className="list">{tab === "trips" ? trips.map((x) => <TripCard key={x.id} trip={x} />) : requests.map((x) => <RequestCard key={x.id} request={x} />)}</div>}
        </div>
      </div>
      {searches?.length ? <SavedSearchList title={t("savedSearches")} searches={searches} removeLabel={t("removeSearch")} /> : null}
    </>
  );
}
