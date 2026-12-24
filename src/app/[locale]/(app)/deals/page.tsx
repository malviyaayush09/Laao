import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/laao/cards";
import { buttonVariants } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { formatInstant } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import { requireViewer } from "@/server/auth";
import { TERMINAL_STATUSES } from "@/server/deals/machine";
import { myDeals } from "@/server/queries";

export default async function DealsPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const viewer = await requireViewer();
  const t = await getTranslations("deal");
  const deals = await myDeals(viewer.id);
  const groups = [
    { key: "active", label: t("active"), items: deals.filter((d) => !TERMINAL_STATUSES.includes(d.status)) },
    { key: "past", label: t("past"), items: deals.filter((d) => TERMINAL_STATUSES.includes(d.status)) },
  ];
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl">{t("listTitle")}</h1>
      {deals.length === 0 ? <EmptyState action={<Link href="/explore" className={buttonVariants({ size: "sm" })}>{(await getTranslations("nav"))("explore")}</Link>}>{t("empty")}</EmptyState> : null}
      {groups.filter((g) => g.items.length).map((g) => (
        <section key={g.key} className="flex flex-col gap-3">
          <h2 className="text-lg text-muted">{g.label}</h2>
          <ul className="flex flex-col gap-3">
            {g.items.map((d) => (
              <li key={d.id}>
                <Link href={`/deals/${d.id}`}>
                  <Card className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-extrabold">{d.title}</p>
                      <p className="text-sm text-muted">{d.traveller_id === viewer.id ? t("traveller") : t("requester")} · {formatInr(d.agreed_reward_paise)} · {formatInstant(d.updated_at)}</p>
                    </div>
                    <Badge tone={TERMINAL_STATUSES.includes(d.status) ? "neutral" : "accent"}>{t(`status_${d.status}`)}</Badge>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
