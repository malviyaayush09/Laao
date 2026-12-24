import { getTranslations, setRequestLocale } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl">{t("title")}</h1>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg">{t("consents")}</h2>
        <p className="text-[15px]">✓ {t("consent_account")}</p>
        <ConsentToggles items={purposes.map((p) => ({ purpose: p, label: t(`consent_${p}`), granted: latest.get(p) ?? false }))} />
      </section>
      <details>
        <summary className="min-h-11 cursor-pointer content-center font-extrabold">{t("consentLog")}</summary>
        <ul className="text-sm">
          {(log ?? []).map((c) => <li key={c.id}>{formatInstant(c.captured_at)} · {c.purpose} · {c.granted ? t("granted") : t("withdrawn")} · {c.policy_version}</li>)}
        </ul>
      </details>
      <Card className="flex flex-col gap-2">
        <h2 className="text-lg">{t("export")}</h2>
        <p className="text-sm text-muted">{t("exportHint")}</p>
        <a href="/api/export" className={buttonVariants({ variant: "secondary", size: "sm", className: "self-start" })} download>{t("export")}</a>
      </Card>
      <DeleteAccount />
    </div>
  );
}
