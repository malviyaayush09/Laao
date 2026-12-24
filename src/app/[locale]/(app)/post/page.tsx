import { getTranslations, setRequestLocale } from "next-intl/server";
import { BagIcon, PlaneIcon } from "@/components/laao/icons";
import { Link } from "@/i18n/navigation";
import { requireViewer } from "@/server/auth";

export default async function PostPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  await requireViewer();
  const t = await getTranslations("post");
  const options = [
    { href: "/post/trip", icon: <PlaneIcon width={32} height={32} />, title: t("tripCta"), sub: t("tripSub") },
    { href: "/post/request", icon: <BagIcon width={32} height={32} />, title: t("requestCta"), sub: t("requestSub") },
  ];
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl">{t("title")}</h1>
      {options.map((o) => (
        <Link key={o.href} href={o.href} className="flex min-h-24 items-center gap-4 rounded-[var(--radius-card)] border-2 border-fg/80 bg-surface p-5 hover:bg-surface-2">
          <span className="text-accent">{o.icon}</span>
          <span>
            <span className="block text-lg font-extrabold">{o.title}</span>
            <span className="text-muted">{o.sub}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
