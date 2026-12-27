import { getTranslations } from "next-intl/server";
import { WorldMap, type WorldLabel, type WorldRoute } from "@/components/laao/world-map";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { formatInr } from "@/lib/money";
import { getReference } from "@/server/reference";

const ROUTES: WorldRoute[] = [
  { country: "US", metroId: "bengaluru" }, { country: "US", metroId: "hyderabad" }, { country: "GB", metroId: "delhi" }, { country: "AE", metroId: "mumbai" },
  { country: "AE", metroId: "kochi" }, { country: "SG", metroId: "chennai" }, { country: "CA", metroId: "delhi" }, { country: "AU", metroId: "bengaluru" },
];

export async function Landing() {
  const [t, tn, ref] = await Promise.all([getTranslations("landing"), getTranslations("nav"), getReference()]);
  const labels: WorldLabel[] = [...new Set(ROUTES.map((r) => r.country))].map((c) => ({ country: c, name: ref.countries.find((x) => x.code === c)?.name ?? c }));
  const steps = (["how1", "how2", "how3", "how4"] as const).map((k) => ({ title: t(`${k}Title`), body: t(k) }));
  const line = (label: string, value: string, cls = "") => (
    <div className={`flex items-baseline justify-between gap-6 py-2.5 ${cls}`}><dt>{label}</dt><dd className="tabular-nums">{value}</dd></div>
  );
  return (
    <div>
      <div className="bg-sea">
        <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <p className="text-lg font-extrabold tracking-tight">Laao</p>
          <nav className="flex items-center gap-5 text-sm font-semibold">
            <Link href="/guide" className="flex min-h-11 items-center">{tn("guide")}</Link>
            <Link href="/" locale="hi" className="flex min-h-11 items-center">हिन्दी</Link>
            <Link href="/sign-in" className="flex min-h-11 items-center">{(await getTranslations("common"))("signIn")}</Link>
          </nav>
        </header>
        <main id="main" className="mx-auto max-w-6xl lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:gap-4 lg:overflow-hidden lg:pb-10">
          <div data-wide className="px-5 pt-6 lg:pb-10 lg:pt-0">
            <h1 className="max-w-[13ch] text-[2.75rem] leading-[1.02] tracking-[-0.025em] sm:text-3xl lg:text-[4.25rem]">{t("headline")}</h1>
            <p className="mt-5 max-w-[34ch] text-base sm:text-lg sm:leading-normal">{t("sub")}</p>
            <div className="mt-7 grid gap-3 sm:flex">
              <Link href="/sign-in" className={buttonVariants({ className: "min-h-13 px-6 text-base" })}>{t("ctaRequest")}</Link>
              <Link href="/sign-in" className={buttonVariants({ variant: "ink", className: "min-h-13 px-6 text-base" })}>{t("ctaTrip")}</Link>
            </div>
          </div>
          <WorldMap routes={ROUTES} labels={labels} alt={t("mapAlt")} view={[84, 42, 392, 452]} wideView={[10, 28, 550, 466]} reveal className="mt-4 lg:-mr-16 lg:mt-0" />
        </main>
      </div>

      <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-14 px-5 py-14 lg:grid-cols-2 lg:py-24">
        <section aria-labelledby="ex-h">
          <h2 id="ex-h" className="text-xl">{t("exampleTitle")}</h2>
          <dl className="mt-5">
            {line(t("exampleItem"), formatInr(2_129_000))}
            {line(t("exampleReward"), formatInr(200_000))}
            {line(t("exampleFee"), formatInr(0))}
            {line(t("exampleTotal"), formatInr(2_329_000), "mt-1 border-t-2 border-fg text-lg font-extrabold")}
            {line(t("exampleIndia"), formatInr(3_200_000), "text-muted")}
          </dl>
          <p className="mt-3 rounded-lg bg-ok-soft px-4 py-3 text-lg font-extrabold text-ok">{t("exampleSave", { amount: formatInr(871_000) })}</p>
          <p className="mt-3 text-xs text-muted">{t("exampleNote")}</p>
        </section>

        <section aria-labelledby="how-h">
          <h2 id="how-h" className="text-xl">{t("howTitle")}</h2>
          <ol className="mt-5">
            {steps.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[1rem_1fr] gap-x-5">
                <span className="flex flex-col items-center" aria-hidden>
                  <span className="mt-1.5 size-3 shrink-0 rounded-full bg-accent" />
                  {i < steps.length - 1 ? <span className="w-0 flex-1 border-l-2 border-dashed border-accent" /> : null}
                </span>
                <div className="pb-7">
                  <h3 className="text-base font-extrabold">{s.title}</h3>
                  <p className="mt-1 max-w-[46ch] text-sm text-muted">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section className="bg-fg text-bg" aria-labelledby="tr-h">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-14 lg:grid-cols-2 lg:gap-16 lg:py-20">
          <h2 id="tr-h" className="text-2xl">{t("travellersTitle")}</h2>
          <div className="flex flex-col items-start gap-6">
            <p className="max-w-[50ch]">{t("travellers")}</p>
            <Link href="/sign-in" className={buttonVariants({ variant: "secondary" })}>{t("ctaTrip")}</Link>
          </div>
        </div>
      </section>
      <footer className="mx-auto flex max-w-6xl flex-wrap gap-x-6 px-5 py-6 text-sm">
        <Link href="/legal/terms" className="flex min-h-11 items-center underline">{t("terms")}</Link>
        <Link href="/legal/privacy" className="flex min-h-11 items-center underline">{t("privacy")}</Link>
        <Link href="/legal/safety" className="flex min-h-11 items-center underline">{t("safety")}</Link>
      </footer>
    </div>
  );
}
