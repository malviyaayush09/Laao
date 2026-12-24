import { getTranslations, setRequestLocale } from "next-intl/server";
import { Alert } from "@/components/ui/card";
import { requireViewer } from "@/server/auth";
import { serviceClient } from "@/server/db/clients";
import { JoinButton } from "./join-button";

export default async function JoinPage({ params }: { params: Promise<{ locale: string; code: string }> }) {
  const { locale, code } = await params;
  setRequestLocale(locale);
  await requireViewer();
  const t = await getTranslations("circles");
  // Look up by invite code with the service client (non-members can't read circles via RLS); expose only the name.
  const { data: circle } = /^[a-f0-9]{16}$/.test(code)
    ? await serviceClient().from("circles").select("name, is_active").eq("invite_code", code).maybeSingle()
    : { data: null };
  if (!circle || !circle.is_active) return <Alert>{t("invalidInvite")}</Alert>;
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl">{t("joinTitle", { name: circle.name })}</h1>
      <p className="text-muted">{t("intro")}</p>
      <JoinButton code={code} label={t("join")} />
    </div>
  );
}
