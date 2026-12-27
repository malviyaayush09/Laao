import { NextResponse } from "next/server";
import { getViewer } from "@/server/auth";
import { serviceClient } from "@/server/db/clients";

/** Data export (DPDP): JSON with the user's own data. */
export async function GET() {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const db = serviceClient();
  const id = viewer.id;
  const [contacts, verifications, trips, requests, deals, messages, ratings, consents, prefs, searches, circles, reports] = await Promise.all([
    db.from("profile_contacts").select("*").eq("user_id", id),
    db.from("verifications").select("kind, status, provider, verified_at").eq("user_id", id),
    db.from("trips").select("*").eq("traveller_id", id),
    db.from("requests").select("*, photos:request_photos(id)").eq("requester_id", id),
    db.from("deals").select("*").or(`traveller_id.eq.${id},requester_id.eq.${id}`),
    db.from("messages").select("deal_id, body, created_at").eq("sender_id", id),
    db.from("ratings").select("*").eq("rater_id", id),
    db.from("consents").select("*").eq("user_id", id),
    db.from("notification_prefs").select("*").eq("user_id", id),
    db.from("saved_searches").select("*").eq("user_id", id),
    db.from("circle_members").select("circle_id, joined_at").eq("user_id", id),
    db.from("reports").select("target_kind, target_id, reason, details, status, created_at").eq("reporter_id", id),
  ]);
  await db.from("data_requests").insert({ user_id: id, kind: "export", status: "done", completed_at: new Date().toISOString() });
  const body = {
    exported_at: new Date().toISOString(), profile: viewer.profile, contacts: contacts.data, verifications: verifications.data,
    trips: trips.data, requests: requests.data, deals: deals.data, messages_sent: messages.data, ratings_given: ratings.data,
    consents: consents.data, notification_prefs: prefs.data, saved_searches: searches.data, circles: circles.data, reports_made: reports.data,
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: { "content-type": "application/json", "content-disposition": `attachment; filename="laao-export-${id}.json"`, "cache-control": "no-store" },
  });
}
