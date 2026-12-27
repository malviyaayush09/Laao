import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState, RequestCard, TripCard } from "@/components/laao/cards";
import { Suitcase, Thing } from "@/components/laao/thing";
import { ProfileCard } from "@/components/laao/profile-card";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { requireViewer } from "@/server/auth";
import { inLaaoCircle } from "@/server/circles/service";
import { userClient } from "@/server/db/clients";
import { profilesById, requestCard, tripCard } from "@/server/queries";
import { getReference } from "@/server/reference";
import { computeTrust } from "@/server/trust/score";
import { ProfileEditor } from "./profile-editor";

export default async function ProfilePage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const viewer = await requireViewer();
  const db = await userClient();
  const [t, tn, th, ref, badges, trips, reqs, contacts, laaoCircle] = await Promise.all([
    getTranslations("profile"), getTranslations("nav"), getTranslations("home"), getReference(),
    db.from("profile_badges").select("kind").eq("user_id", viewer.id),
    db.from("trips").select("*").eq("traveller_id", viewer.id).order("arrival_date", { ascending: false }).limit(20),
    db.from("requests").select("*").eq("requester_id", viewer.id).order("created_at", { ascending: false }).limit(20),
    db.from("profile_contacts").select("whatsapp_e164").eq("user_id", viewer.id).maybeSingle(),
    inLaaoCircle(db, viewer.id),
  ]);
  const kinds = [...new Set((badges.data ?? []).map((b) => b.kind).filter((k): k is string => Boolean(k)))];
  if (laaoCircle) kinds.push("circle");
  const improve = computeTrust({
    phoneVerified: kinds.includes("phone"), emailVerified: kinds.includes("email"), idVerified: kinds.includes("id"), circleMember: kinds.includes("circle"),
    flightVerified: kinds.includes("flight"), dealsCompleted: viewer.profile.deals_completed, avgRating: null, ratingCount: 0, onTimePurchaseRate: null,
    purchasesCounted: 0, accountAgeDays: 0, disputesLost: 0, cancellationsAfterAccept180d: 0,
  }).improve;
  const people = await profilesById([viewer.id]);
  return (
    <>
      <div className="duo">
        <ProfileCard profile={viewer.profile} badges={kinds} improve={improve} />
        <aside className="flex flex-col gap-7">
          <nav aria-label={t("title")}>
            <ul className="lines">
              {(["circles", "settings", "notifications"] as const).map((k) => <li key={k}><Link href={`/${k}`} className="name flex min-h-14 items-center hover:text-tag">{tn(k)}</Link></li>)}
            </ul>
          </nav>
          <ProfileEditor
            displayName={viewer.profile.display_name} bio={viewer.profile.bio ?? ""} homeCityId={viewer.profile.home_city_id ?? ""}
            whatsapp={contacts.data?.whatsapp_e164 ?? ""} cities={ref.metros.map((c) => ({ id: c.id, name: c.name }))}
          />
        </aside>
      </div>
      <div className="pad mt-12 grid gap-12 lg:mt-16 lg:grid-cols-2 lg:gap-x-20">
        <section>
          <h2 className="head mb-4">{t("yourTrips")}</h2>
          {(trips.data ?? []).length === 0 ? <EmptyState art={<Suitcase id="empty" kg={6} />} action={<Link href="/post/trip" className={buttonVariants()}>{th("postTrip")}</Link>}>{t("noTrips")}</EmptyState> : null}
          <div className="list">{(trips.data ?? []).map((x) => <TripCard key={x.id} trip={tripCard(x, ref, people)} />)}</div>
        </section>
        <section>
          <h2 className="head mb-4">{t("yourRequests")}</h2>
          {(reqs.data ?? []).length === 0 ? <EmptyState art={<Thing name="parcel" asked />} action={<Link href="/post/request" className={buttonVariants()}>{th("postRequest")}</Link>}>{t("noRequests")}</EmptyState> : null}
          <div className="list">{(reqs.data ?? []).map((x) => <RequestCard key={x.id} request={requestCard(x, ref, people)} />)}</div>
        </section>
      </div>
    </>
  );
}
