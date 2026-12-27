import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/laao/cards";
import { Case } from "@/components/laao/case";
import { DealRow, DealRows, Packing } from "@/components/laao/deal-row";
import { Thing } from "@/components/laao/thing";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { requireViewer } from "@/server/auth";
import { TERMINAL_STATUSES } from "@/server/deals/machine";
import { myDeals } from "@/server/queries";

/** Everything you're carrying in one bag, everything coming to you beside it, finished deals underneath. */
export default async function DealsPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const viewer = await requireViewer();
  const [t, tn, th] = await Promise.all([getTranslations("deal"), getTranslations("nav"), getTranslations("home")]);
  const deals = await myDeals(viewer.id);
  const active = deals.filter((d) => !TERMINAL_STATUSES.includes(d.status));
  const past = deals.filter((d) => TERMINAL_STATUSES.includes(d.status));
  const carrying = active.filter((d) => d.traveller_id === viewer.id);
  const coming = active.filter((d) => d.traveller_id !== viewer.id);
  const inside = carrying.length ? carrying : coming;
  const outside = carrying.length ? coming : [];
  return (
    <div className="duo">
      <Case strap={active.length > 0} inner="lg:min-h-[28rem]">
        <h1 className="title mb-2">{t("listTitle")}</h1>
        {deals.length === 0 ? <EmptyState art={<Thing name="parcel" asked />} action={<Link href="/explore" className={buttonVariants()}>{tn("explore")}</Link>}>{t("empty")}</EmptyState> : null}
        {active.length ? (
          <section aria-label={t("active")}>
            <h2 className="mb-6 text-lg lg:mb-10">{carrying.length ? th("yourBag") : th("coming")}</h2>
            <Packing deals={inside} viewerId={viewer.id} />
          </section>
        ) : null}
      </Case>
      <aside className="flex flex-col gap-10">
        {outside.length ? <section><h2 className="head mb-4">{th("elsewhere")}</h2><div className="list"><DealRows deals={outside} viewerId={viewer.id} /></div></section> : null}
        {past.length ? <section><h2 className="head mb-4">{t("past")}</h2><div className="list">{past.map((d) => <DealRow key={d.id} deal={d} />)}</div></section> : null}
      </aside>
    </div>
  );
}
