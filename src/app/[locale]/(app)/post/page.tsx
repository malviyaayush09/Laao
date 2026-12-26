import { getTranslations, setRequestLocale } from "next-intl/server";
import { ChevronRightIcon, PackageIcon, PlaneIcon } from "@/components/laao/icons";
import { Link } from "@/i18n/navigation";
import { requireViewer } from "@/server/auth";

export default async function PostPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  await requireViewer();
  const t = await getTranslations("post");
  const options = [
    { href: "/post/trip", icon: <PlaneIcon width={28} height={28} />, title: t("tripCta"), sub: t("tripSub") },
    { href: "/post/request", icon: <PackageIcon width={28} height={28} />, title: t("requestCta"), sub: t("requestSub") },
  ];
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-xl">{t("title")}</h1>
      {options.map((o) => (
        <Link key={o.href} href={o.href} className="grid min-h-24 grid-cols-[auto_1fr_auto] items-center gap-4 rounded-xl bg-surface p-5 ring-1 ring-line hover:ring-fg">
          {o.icon}
          <span>
            <span className="block text-lg font-extrabold leading-tight">{o.title}</span>
            <span className="mt-1 block text-sm text-muted">{o.sub}</span>
          </span>
          <ChevronRightIcon className="text-muted" />
        </Link>
      ))}
    </div>
  );
}
