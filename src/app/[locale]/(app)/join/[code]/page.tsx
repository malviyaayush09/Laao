import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/laao/cards";
import { buttonVariants } from "@/components/ui/button";
import { Link, redirect } from "@/i18n/navigation";
import { requireViewer } from "@/server/auth";
import { circleByInvite, openCircleIds } from "@/server/circles/service";
import { userClient } from "@/server/db/clients";
import { JoinButton } from "./join-button";

export default async function JoinPage({ params }: { params: Promise<{ locale: string; code: string }> }) {
  const { locale, code } = await params;
  setRequestLocale(locale);
  const viewer = await requireViewer({ invite: `/join/${code}` });
  const [t, circle] = await Promise.all([getTranslations("circles"), circleByInvite(code)]);
  if (!circle) {
    return (
      <EmptyState action={<Link href="/circles" className={buttonVariants({ variant: "ink" })}>{t("goToCircles")}</Link>}>{t("invalidInvite")}</EmptyState>
    );
  }
  if ((await openCircleIds(await userClient(), viewer.id)).includes(circle.id)) return redirect({ href: `/circles/${circle.id}`, locale });
  return (
    <div className="flex flex-col gap-4">
      <h1 className="break-words text-xl">{t("joinTitle", { name: circle.name })}</h1>
      {circle.description ? <p className="break-words">{circle.description}</p> : null}
      <p className="text-muted">{circle.runBy ? `${t("runBy", { name: circle.runBy })} ` : ""}{t("members", { count: circle.members })}.</p>
      <p className="text-muted">{t("joinMeans")}</p>
      <JoinButton code={code} label={t("join")} />
    </div>
  );
}
