import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState, RequestCard, TripCard } from "@/components/laao/cards";
import { ProfileCard } from "@/components/laao/profile-card";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { requireViewer } from "@/server/auth";
import { userClient } from "@/server/db/clients";
import { profilesById, requestCard, tripCard } from "@/server/queries";
import { getReference } from "@/server/reference";
import { computeTrust } from "@/server/trust/score";
import { ProfileEditor } from "./profile-editor";

export default async function ProfilePage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const viewer = await requireViewer();
  const db = await userClient();
  const [t, tn, ref, badges, trips, reqs, contacts, circles] = await Promise.all([
    getTranslations("profile"), getTranslations("nav"), getReference(),
    db.from("profile_badges").select("kind").eq("user_id", viewer.id),
    db.from("trips").select("*").eq("traveller_id", viewer.id).order("arrival_date", { ascending: false }).limit(20),
    db.from("requests").select("*").eq("requester_id", viewer.id).order("created_at", { ascending: false }).limit(20),
    db.from("profile_contacts").select("whatsapp_e164").eq("user_id", viewer.id).maybeSingle(),
    db.from("circle_members").select("circle_id").eq("user_id", viewer.id),
  ]);
  const kinds = [...new Set((badges.data ?? []).map((b) => b.kind).filter((k): k is string => Boolean(k)))];
  if ((circles.data ?? []).length) kinds.push("circle");
  const improve = computeTrust({
    phoneVerified: kinds.includes("phone"), emailVerified: kinds.includes("email"), idVerified: kinds.includes("id"), circleMember: kinds.includes("circle"),
    flightVerified: kinds.includes("flight"), dealsCompleted: viewer.profile.deals_completed, avgRating: null, ratingCount: 0, onTimePurchaseRate: null,
    purchasesCounted: 0, accountAgeDays: 0, disputesLost: 0, cancellationsAfterAccept180d: 0,
  }).improve.filter((l) => !["id_verified", "flight_verified"].includes(l.key) || true);
  const people = await profilesById([viewer.id]);
  return (
    <div className="flex flex-col gap-6">
      <ProfileCard profile={viewer.profile} badges={kinds} improve={improve} />
      <div className="flex flex-wrap gap-2">
        <Link href="/circles" className={buttonVariants({ variant: "secondary", size: "sm" })}>{tn("circles")}</Link>
        <Link href="/settings" className={buttonVariants({ variant: "secondary", size: "sm" })}>{tn("settings")}</Link>
        <Link href="/notifications" className={buttonVariants({ variant: "secondary", size: "sm" })}>{tn("notifications")}</Link>
      </div>
      <ProfileEditor
        displayName={viewer.profile.display_name} bio={viewer.profile.bio ?? ""} homeCityId={viewer.profile.home_city_id ?? ""}
        whatsapp={contacts.data?.whatsapp_e164 ?? ""} cities={ref.metros.map((c) => ({ id: c.id, name: c.name }))}
      />
      <section className="flex flex-col gap-3">
        <h2 className="text-xl">{t("yourTrips")}</h2>
        {(trips.data ?? []).length === 0 ? <EmptyState action={<Link href="/post/trip" className={buttonVariants({ size: "sm" })}>{(await getTranslations("home"))("postTrip")}</Link>}>{t("noTrips")}</EmptyState> : null}
        {(trips.data ?? []).map((x) => <TripCard key={x.id} trip={tripCard(x, ref, people)} />)}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl">{t("yourRequests")}</h2>
        {(reqs.data ?? []).length === 0 ? <EmptyState action={<Link href="/post/request" className={buttonVariants({ size: "sm" })}>{(await getTranslations("home"))("postRequest")}</Link>}>{t("noRequests")}</EmptyState> : null}
        {(reqs.data ?? []).map((x) => <RequestCard key={x.id} request={requestCard(x, ref, people)} />)}
      </section>
    </div>
  );
}
