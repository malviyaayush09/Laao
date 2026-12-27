import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/laao/cards";
import { Case } from "@/components/laao/case";
import { Suitcase } from "@/components/laao/thing";
import { buttonVariants } from "@/components/ui/button";
import { Link, redirect } from "@/i18n/navigation";
import { requireViewer } from "@/server/auth";
import { circleByInvite, openCircleIds } from "@/server/circles/service";
import { userClient } from "@/server/db/clients";
import { JoinButton } from "./join-button";

/** What WhatsApp shows under a shared link. */
export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const [t, circle] = await Promise.all([getTranslations("circles"), params.then((p) => circleByInvite(p.code))]);
  if (!circle) return {};
  const title = t("signInTitle", { name: circle.name });
  return { title, openGraph: { title } };
}

export default async function JoinPage({ params }: { params: Promise<{ locale: string; code: string }> }) {
  const { locale, code } = await params;
  setRequestLocale(locale);
  const viewer = await requireViewer({ invite: `/join/${code}` });
  const [t, circle] = await Promise.all([getTranslations("circles"), circleByInvite(code)]);
  if (!circle) {
    return (
      <div className="solo"><Case className="strip"><EmptyState art={<Suitcase id="empty" kg={5} />} action={<Link href="/circles" className={buttonVariants()}>{t("goToCircles")}</Link>}>{t("invalidInvite")}</EmptyState></Case></div>
    );
  }
  if ((await openCircleIds(await userClient(), viewer.id)).includes(circle.id)) return redirect({ href: `/circles/${circle.id}`, locale });
  return (
    <div className="solo">
      <Case className="strip" inner="flex flex-col items-start gap-4">
        <h1 className="title">{t("joinTitle", { name: circle.name })}</h1>
        {circle.description ? <p className="break-words text-lg">{circle.description}</p> : null}
        <p className="font-semibold">{circle.runBy ? `${t("runBy", { name: circle.runBy })} ` : ""}{t("members", { count: circle.members })}.</p>
        <p className="mb-3 max-w-(--measure) text-quiet">{t("joinMeans")}</p>
        <JoinButton code={code} label={t("join")} />
      </Case>
    </div>
  );
}
