import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/laao/cards";
import { DealRow } from "@/components/laao/deal-row";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { requireViewer } from "@/server/auth";
import { TERMINAL_STATUSES } from "@/server/deals/machine";
import { myDeals } from "@/server/queries";

export default async function DealsPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const viewer = await requireViewer();
  const [t, tn] = await Promise.all([getTranslations("deal"), getTranslations("nav")]);
  const deals = await myDeals(viewer.id);
  const groups = [
    { key: "active", label: t("active"), items: deals.filter((d) => !TERMINAL_STATUSES.includes(d.status)) },
    { key: "past", label: t("past"), items: deals.filter((d) => TERMINAL_STATUSES.includes(d.status)) },
  ];
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-xl">{t("listTitle")}</h1>
      {deals.length === 0 ? <EmptyState action={<Link href="/explore" className={buttonVariants()}>{tn("explore")}</Link>}>{t("empty")}</EmptyState> : null}
      {groups.filter((g) => g.items.length).map((g) => (
        <section key={g.key} className="flex flex-col gap-2">
          <h2 className="text-lg">{g.label}</h2>
          {g.items.map((d) => <DealRow key={d.id} deal={d} viewerId={viewer.id} />)}
        </section>
      ))}
    </div>
  );
}
