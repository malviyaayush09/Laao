import { getTranslations } from "next-intl/server";
import { Case } from "@/components/laao/case";
import { PublicBar } from "@/components/laao/public-bar";
import { Suitcase, Thing } from "@/components/laao/thing";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { formatInr } from "@/lib/money";

/** What a stranger sees: a suitcase lying open with room left in it. The two ways in are the tags tied to what's inside. */
export async function Landing() {
  const [t, tn, tc] = await Promise.all([getTranslations("landing"), getTranslations("nav"), getTranslations("common")]);
  const steps = (["how1", "how2", "how3", "how4"] as const).map((k) => ({ title: t(`${k}Title`), body: t(k) }));
  return (
    <>
      <PublicBar label={tn("primary")}>
        <Link href="/guide" className="go">{tn("guide")}</Link>
        <Link href="/" locale="hi" lang="hi" className="go">हिन्दी</Link>
        <Link href="/sign-in" className="go go-on">{tc("signIn")}</Link>
      </PublicBar>
      <main id="main" className="pb-0">
        <div className="solo">
          <Case strap className="hero-case" inner="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-12">
            <div className="flex flex-col justify-between gap-6 lg:min-h-[33rem]">
              <h1 className="hero">{t("headline")}</h1>
              <p className="max-w-[40ch] text-lg">{t("sub")}</p>
            </div>
            <div className="packing packing-loose">
              <Link href="/sign-in" className="packed"><Thing name="earbuds" /><span className="tag label"><strong>{t("ctaRequest")}</strong><span>{t("exampleItem")}</span></span></Link>
              <Link href="/sign-in" className="packed is-asked"><Thing name="laptop" asked /><span className="tag label tag-slip"><strong>{t("ctaTrip")}</strong></span></Link>
            </div>
          </Case>
        </div>

        <section aria-labelledby="ex-h" className="pad mt-14 grid items-end gap-8 lg:mt-20 lg:grid-cols-[minmax(0,29rem)_minmax(0,1fr)] lg:gap-20">
          <div className="paper receipt">
            <h2 id="ex-h" className="head mb-3">{t("exampleTitle")}</h2>
            <dl className="sum">
              <div><dt>{t("exampleItem")}</dt><dd>{formatInr(2_129_000)}</dd></div>
              <div><dt>{t("exampleReward")}</dt><dd>{formatInr(200_000)}</dd></div>
              <div><dt>{t("exampleFee")}</dt><dd>{formatInr(0)}</dd></div>
              <div className="sum-total"><dt>{t("exampleTotal")}</dt><dd>{formatInr(2_329_000)}</dd></div>
              <div className="text-quiet"><dt>{t("exampleIndia")}</dt><dd>{formatInr(3_200_000)}</dd></div>
            </dl>
            <p className="mt-2 text-sm text-quiet">{t("exampleNote")}</p>
          </div>
          <p className="huge max-w-[9ch] pb-4 max-lg:order-first">{t("exampleSave", { amount: formatInr(871_000) })}</p>
        </section>

        <section aria-labelledby="how-h" className="pad mt-16 lg:mt-24">
          <h2 id="how-h" className="title mb-8 lg:mb-10">{t("howTitle")}</h2>
          <ol className="holes holes-4">
            {steps.map((s) => (
              <li key={s.title} data-hole="done">
                <h3 className="name">{s.title}</h3>
                <p className="mt-1.5 max-w-[42ch] text-quiet">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="tr-h" className="pad mt-16 grid items-end gap-8 lg:mt-24 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-20">
          <div className="flex flex-col items-start gap-5">
            <h2 id="tr-h" className="title">{t("travellersTitle")}</h2>
            <p className="max-w-[56ch] text-lg">{t("travellers")}</p>
            <Link href="/sign-in" className={buttonVariants({ size: "big" })}>{t("ctaTrip")}</Link>
          </div>
          <div aria-hidden className="queue">
            <Suitcase id="a" kg={3} /><Suitcase id="d" kg={12} /><Suitcase id="b" kg={7} />
          </div>
        </section>
      </main>
      <footer className="bar mt-12 border-t border-rule">
        <Link href="/legal/terms" className="go">{t("terms")}</Link>
        <Link href="/legal/privacy" className="go">{t("privacy")}</Link>
        <Link href="/legal/safety" className="go">{t("safety")}</Link>
      </footer>
    </>
  );
}
