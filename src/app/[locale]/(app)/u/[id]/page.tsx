import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ProfileCard } from "@/components/laao/profile-card";
import { requireViewer } from "@/server/auth";
import { userClient } from "@/server/db/clients";

export default async function PublicProfilePage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  await requireViewer();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await userClient();
  const [{ data: profile }, { data: badges }] = await Promise.all([
    db.from("profiles").select("*").eq("id", id).maybeSingle(),
    db.from("profile_badges").select("kind").eq("user_id", id),
  ]);
  if (!profile) notFound();
  return <div className="solo"><ProfileCard profile={profile} badges={[...new Set((badges ?? []).map((b) => b.kind).filter((k): k is string => Boolean(k)))]} /></div>;
}
