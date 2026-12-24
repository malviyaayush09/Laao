import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export async function Landing() {
  const t = await getTranslations("landing");
  const steps = [
    { title: t("how1Title"), body: t("how1") },
    { title: t("how2Title"), body: t("how2") },
    { title: t("how3Title"), body: t("how3") },
  ];
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-xl flex-col gap-8 px-5 py-8">
      <p className="text-2xl font-extrabold text-accent">Laao</p>
      <h1 className="text-4xl">{t("headline")}</h1>
      <div className="route-line" aria-hidden />
      <p className="text-lg">{t("sub")}</p>
      <Link href="/sign-in" className={buttonVariants({ size: "full" })}>{t("ctaStart")}</Link>
      <ol className="flex flex-col gap-4">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent font-extrabold text-accent-fg">{i + 1}</span>
            <div>
              <h2 className="text-lg">{s.title}</h2>
              <p className="text-muted">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <nav className="mt-auto flex gap-4 text-sm underline">
        <Link href="/legal/terms">Terms</Link>
        <Link href="/legal/privacy">Privacy</Link>
        <Link href="/legal/safety">Safety</Link>
        <Link href="/" locale="hi">हिन्दी</Link>
      </nav>
    </main>
  );
}
