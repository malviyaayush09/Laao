import { getTranslations, setRequestLocale } from "next-intl/server";
import { Case } from "@/components/laao/case";
import { Suitcase, Thing } from "@/components/laao/thing";
import { Link } from "@/i18n/navigation";
import { requireViewer } from "@/server/auth";

/** One question, and two things to pick up: what you want, or the bag you're bringing. */
export default async function PostPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  await requireViewer();
  const [t, th] = await Promise.all([getTranslations("post"), getTranslations("home")]);
  const options = [
    { href: "/post/request", art: <Thing name="parcel" asked />, title: t("requestCta"), sub: t("requestSub"), act: th("postRequest") },
    { href: "/post/trip", art: <Suitcase id="b" kg={9} />, title: t("tripCta"), sub: t("tripSub"), act: th("postTrip") },
  ];
  return (
    <div className="solo">
      <Case>
        <h1 className="title mb-6 lg:mb-10">{t("title")}</h1>
        <div className="halves">
          {options.map((o) => (
            <Link key={o.href} href={o.href} className="half">
              <span className="block h-36 w-40 lg:h-60 lg:w-64 [&>svg]:size-full">{o.art}</span>
              <span className="min-w-0"><span className="head block">{o.title}</span><span className="mt-1.5 block text-quiet">{o.sub}</span></span>
              <span className="tag act act-big">{o.act}</span>
            </Link>
          ))}
        </div>
      </Case>
    </div>
  );
}
