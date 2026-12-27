import { getTranslations, setRequestLocale } from "next-intl/server";
import { Case } from "@/components/laao/case";
import { buttonVariants } from "@/components/ui/button";
import { formatInstant } from "@/lib/dates";
import { requireViewer } from "@/server/auth";
import { userClient } from "@/server/db/clients";
import { ConsentToggles, DeleteAccount } from "./privacy-forms";

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const viewer = await requireViewer();
  const t = await getTranslations("privacy");
  const db = await userClient();
  const { data: log } = await db.from("consents").select("*").eq("user_id", viewer.id).order("captured_at", { ascending: false });
  const latest = new Map<string, boolean>();
  for (const c of [...(log ?? [])].reverse()) latest.set(c.purpose, c.granted);
  const purposes = ["email_updates", "whatsapp", "push", "marketing"] as const;
  return (
    <div className="duo">
      <Case inner="flex flex-col gap-6">
        <h1 className="title">{t("title")}</h1>
        <section>
          <h2 className="head mb-2">{t("consents")}</h2>
          <p className="mb-1 text-quiet">{t("consent_account")}</p>
          <ConsentToggles items={purposes.map((p) => ({ purpose: p, label: t(`consent_${p}`), granted: latest.get(p) ?? false }))} />
        </section>
        <details>
          <summary className="word">{t("consentLog")}</summary>
          <dl className="sum mt-2">
            {(log ?? []).map((c) => <div key={c.id}><dt>{(purposes as readonly string[]).includes(c.purpose) ? t(`consent_${c.purpose}` as never) : t("consent_account")}<span className="block text-sm text-quiet">{formatInstant(c.captured_at)}, {c.policy_version}</span></dt><dd>{c.granted ? t("granted") : t("withdrawn")}</dd></div>)}
          </dl>
        </details>
      </Case>
      <aside className="flex flex-col gap-10">
        <section className="flex flex-col items-start gap-2">
          <h2 className="head">{t("export")}</h2>
          <p className="text-quiet">{t("exportHint")}</p>
          <a href="/api/export" className={buttonVariants({ className: "mt-2" })} download>{t("export")}</a>
        </section>
        <DeleteAccount />
      </aside>
    </div>
  );
}
