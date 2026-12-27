/**
 * RLS acceptance tests (Phase 1) against the dev Supabase project, using real user JWTs.
 * Proves: contacts hidden before ACCEPTED; non-parties can't read messages/receipts; users can't edit others' rows;
 * plus deal_events append-only, handover codes server-only, config admin-only, circle/blocked visibility.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { deleteUsers, makeRequest, makeTrip, makeUser, service, type TestUser } from "./helpers";

let A: TestUser; // traveller
let B: TestUser; // requester
let C: TestUser; // outsider
let dealId: string;
let tripId: string;
let requestId: string;
const svc = service();
const receiptPath = () => `${dealId}/rls-test.png`;

beforeAll(async () => {
  [A, B, C] = await Promise.all([makeUser("traveller"), makeUser("requester"), makeUser("outsider")]);
  await svc.from("profile_contacts").update({ phone_e164: `+9198${String(Date.now()).slice(-8)}` }).eq("user_id", A.id);
  const trip = await makeTrip(A.id);
  const req = await makeRequest(B.id);
  tripId = trip.id;
  requestId = req.id;
  const { data, error } = await svc.rpc("create_deal", {
    p_trip_id: trip.id, p_request_id: req.id, p_by_side: "traveller", p_by_user: A.id, p_reward_paise: 200_000,
    p_message: "hi", p_offer_expires_at: new Date(Date.now() + 48 * 3_600_000).toISOString(), p_fee_paise: 0,
  });
  if (error) throw error;
  dealId = (data as { id: string }).id;
});

afterAll(async () => {
  if (dealId) await svc.storage.from("receipts").remove([receiptPath()]);
  await deleteUsers([A, B, C].filter(Boolean));
});

describe("contact details", () => {
  it("are hidden from the counterparty before the deal is accepted", async () => {
    const { data } = await B.db.from("profile_contacts").select("*").eq("user_id", A.id);
    expect(data).toEqual([]);
  });
  it("are always visible to their owner", async () => {
    const { data } = await A.db.from("profile_contacts").select("email").eq("user_id", A.id).single();
    expect(data?.email).toBe(A.email);
  });
  it("become visible to the counterparty after ACCEPTED, but never to outsiders", async () => {
    const { error } = await svc.rpc("apply_deal_transition", {
      p_deal_id: dealId, p_expected: "OFFERED", p_event: "accept", p_actor_id: B.id, p_actor_kind: "requester", p_payload: {}, p_patch: {},
    });
    expect(error).toBeNull();
    const seen = await B.db.from("profile_contacts").select("phone_e164, email").eq("user_id", A.id).single();
    expect(seen.data?.email).toBe(A.email);
    expect(seen.data?.phone_e164).toMatch(/^\+91/);
    const outsider = await C.db.from("profile_contacts").select("*").in("user_id", [A.id, B.id]);
    expect(outsider.data).toEqual([]);
  });
});

describe("messages and receipts", () => {
  beforeAll(async () => {
    await svc.from("messages").insert({ deal_id: dealId, sender_id: A.id, body: "Bought it" });
    await svc.storage.from("receipts").upload(receiptPath(), Buffer.from("png"), { contentType: "image/png", upsert: true });
    await svc.from("receipts").insert({ deal_id: dealId, uploaded_by: A.id, storage_path: receiptPath() });
  });
  it("parties can read messages; outsiders cannot", async () => {
    expect((await B.db.from("messages").select("body").eq("deal_id", dealId)).data).toEqual([{ body: "Bought it" }]);
    expect((await C.db.from("messages").select("*").eq("deal_id", dealId)).data).toEqual([]);
  });
  it("new messages reach a signed-in party live, and an outsider never", async () => {
    const heard: Record<string, boolean> = {};
    const join = async (u: TestUser, name: string) => {
      await u.db.realtime.setAuth((await u.db.auth.getSession()).data.session?.access_token ?? null);
      // "SUBSCRIBED" only means the channel is open. The database starts feeding it a moment later, and says so.
      let fed = () => {};
      const ready = new Promise<void>((ok, no) => { fed = ok; setTimeout(() => no(new Error("live updates never started")), 20_000); });
      const ch = u.db.channel(`rls-${name}`).on("system", {}, (m: { extension?: string; status?: string }) => { if (m.extension === "postgres_changes" && m.status === "ok") fed(); }).on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `deal_id=eq.${dealId}` }, () => { heard[name] = true; });
      await new Promise<void>((ok, no) => ch.subscribe((s, e) => (s === "SUBSCRIBED" ? ok() : s === "CLOSED" ? undefined : no(e ?? new Error(s)))));
      await ready;
      return () => u.db.removeChannel(ch);
    };
    const leave = await Promise.all([join(B, "party"), join(C, "outsider")]);
    const { data: sent } = await svc.from("messages").insert({ deal_id: dealId, sender_id: A.id, body: "live" }).select("id").single();
    await new Promise((r) => setTimeout(r, 4000));
    await svc.from("messages").delete().eq("id", sent?.id ?? "");
    await Promise.all(leave.map((f) => f()));
    expect(heard).toEqual({ party: true });
  });
  it("nobody can insert chat messages directly (server-only, after safety scan)", async () => {
    const { error } = await A.db.from("messages").insert({ deal_id: dealId, sender_id: A.id, body: "pay advance on UPI" });
    expect(error).not.toBeNull();
  });
  it("parties can read receipt rows; outsiders cannot", async () => {
    expect((await B.db.from("receipts").select("id").eq("deal_id", dealId)).data).toHaveLength(1);
    expect((await C.db.from("receipts").select("id").eq("deal_id", dealId)).data).toEqual([]);
  });
  it("receipt files cannot be read directly from storage by anyone but the server", async () => {
    for (const u of [C, B]) {
      const dl = await u.db.storage.from("receipts").download(receiptPath());
      expect(dl.data).toBeNull();
      const signed = await u.db.storage.from("receipts").createSignedUrl(receiptPath(), 60);
      expect(signed.data).toBeNull();
    }
  });
  it("outsiders cannot read offers or deal events", async () => {
    expect((await C.db.from("offers").select("*").eq("deal_id", dealId)).data).toEqual([]);
    expect((await C.db.from("deal_events").select("*").eq("deal_id", dealId)).data).toEqual([]);
    expect((await C.db.from("deals").select("*").eq("id", dealId)).data).toEqual([]);
  });
});

describe("cross-user edits", () => {
  it("users cannot update another user's profile", async () => {
    await B.db.from("profiles").update({ display_name: "hacked" }).eq("id", A.id);
    const { data } = await svc.from("profiles").select("display_name").eq("id", A.id).single();
    expect(data?.display_name).toBe("traveller");
  });
  it("users cannot change protected profile columns on their own row", async () => {
    const { error } = await B.db.from("profiles").update({ trust_score: 100 }).eq("id", B.id);
    expect(error).not.toBeNull();
  });
  it("users can update their own allowed profile fields", async () => {
    const { error } = await B.db.from("profiles").update({ bio: "hello" }).eq("id", B.id);
    expect(error).toBeNull();
  });
  it("users cannot edit or cancel another user's trip or request", async () => {
    await B.db.from("trips").update({ status: "cancelled" }).eq("id", tripId);
    await A.db.from("requests").update({ status: "cancelled" }).eq("id", requestId);
    expect((await svc.from("trips").select("status").eq("id", tripId).single()).data?.status).toBe("open");
    expect((await svc.from("requests").select("status").eq("id", requestId).single()).data?.status).not.toBe("cancelled");
  });
  it("users cannot post trips or requests directly as someone else (or at all, bypassing validation)", async () => {
    const t = await B.db.from("trips").insert({ traveller_id: A.id, from_country: "US", from_city: "X", to_city_id: "bengaluru", arrival_date: "2030-01-01", spare_weight_kg: 1, max_item_value_paise: 100 });
    expect(t.error).not.toBeNull();
  });
  it("users cannot change deal status directly", async () => {
    await A.db.from("deals").update({ status: "COMPLETED" }).eq("id", dealId);
    expect((await svc.from("deals").select("status").eq("id", dealId).single()).data?.status).toBe("ACCEPTED");
    const rpc = await A.db.rpc("apply_deal_transition", { p_deal_id: dealId, p_expected: "ACCEPTED", p_event: "purchase", p_actor_id: A.id, p_actor_kind: "traveller", p_payload: {}, p_patch: {} });
    expect(rpc.error).not.toBeNull();
  });
  it("users cannot read, edit or delete another user's saved searches and prefs", async () => {
    const { data: s } = await svc.from("saved_searches").insert({ user_id: A.id, kind: "trips", label: "mine" }).select("id").single();
    expect((await B.db.from("saved_searches").select("*").eq("user_id", A.id)).data).toEqual([]);
    await B.db.from("saved_searches").delete().eq("id", s?.id ?? "");
    expect((await svc.from("saved_searches").select("id").eq("id", s?.id ?? "")).data).toHaveLength(1);
    const ins = await B.db.from("notification_prefs").insert({ user_id: A.id, event: "offer", channel: "email", enabled: false });
    expect(ins.error).not.toBeNull();
  });
  it("users cannot file reports or consents as someone else, or grant themselves admin", async () => {
    expect((await B.db.from("reports").insert({ reporter_id: A.id, target_kind: "user", target_id: C.id, reason: "spam" })).error).not.toBeNull();
    expect((await B.db.from("consents").insert({ user_id: A.id, purpose: "marketing", granted: true, policy_version: "x" })).error).not.toBeNull();
    expect((await B.db.from("user_roles").insert({ user_id: B.id, role: "admin" })).error).not.toBeNull();
  });
});

describe("audit and secrets", () => {
  it("deal_events are append-only, even for the service role", async () => {
    const upd = await svc.from("deal_events").update({ event: "tampered" }).eq("deal_id", dealId);
    expect(upd.error).not.toBeNull();
    const del = await svc.from("deal_events").delete().eq("deal_id", dealId);
    expect(del.error).not.toBeNull();
    expect((await svc.from("deal_events").select("id").eq("deal_id", dealId)).data?.length).toBeGreaterThanOrEqual(2);
  });
  it("handover codes are never readable by clients, even deal parties", async () => {
    expect((await B.db.from("handover_codes").select("*").eq("deal_id", dealId)).data ?? []).toEqual([]);
    expect((await A.db.from("handover_codes").select("*").eq("deal_id", dealId)).data ?? []).toEqual([]);
  });
  it("non-admins cannot write config tables", async () => {
    const ins = await B.db.from("restricted_items").insert({ pattern: "x", level: "restricted", reason_key: "x", source_url: "https://x", effective_from: "2026-01-01" });
    expect(ins.error).not.toBeNull();
    await B.db.from("fees_config").update({ applies_in_phase1: true }).neq("id", "00000000-0000-0000-0000-000000000000");
    expect((await svc.from("fees_config").select("applies_in_phase1")).data?.every((r) => r.applies_in_phase1 === false)).toBe(true);
  });
  it("anonymous visitors cannot read posts or profiles", async () => {
    const { createClient } = await import("@supabase/supabase-js");
    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "", { auth: { persistSession: false } });
    expect((await anon.from("trips").select("id").limit(1)).data ?? []).toEqual([]);
    expect((await anon.from("profiles").select("id").limit(1)).data ?? []).toEqual([]);
  });
});

describe("pick up and bring", () => {
  let pickupDeal: string;
  let pickupRequest: string;
  let circleId: string;
  const photo = () => `${pickupDeal}/rls.png`;
  beforeAll(async () => {
    circleId = (await svc.from("circles").insert({ name: "RLS pickup", slug: `rls-pickup-${Date.now()}` }).select("id").single()).data?.id ?? "";
    await svc.from("circle_members").insert([{ circle_id: circleId, user_id: A.id }, { circle_id: circleId, user_id: B.id }]);
    const trip = await makeTrip(A.id);
    const { data: r, error } = await svc.from("requests").insert({
      kind: "pickup", pickup_city_id: "san-francisco", requester_id: B.id, title: "RLS pickup", category_slug: "electronics", price_minor: 100_000, price_currency: "INR",
      price_inr_paise: 100_000, reward_paise: 50_000, from_country: "US", deliver_city_id: "bengaluru", est_weight_kg: 0.3, visibility: "circles",
    }).select("id").single();
    if (error) throw error;
    pickupRequest = r.id;
    await svc.from("request_items").insert({ request_id: r.id, name: "AirPods", quantity: 1, value_paise: 100_000 });
    const made = await svc.rpc("create_deal", { p_trip_id: trip.id, p_request_id: r.id, p_by_side: "traveller", p_by_user: A.id, p_reward_paise: 50_000, p_message: null, p_offer_expires_at: new Date(Date.now() + 1e8).toISOString(), p_fee_paise: 0 });
    if (made.error) throw made.error;
    pickupDeal = made.data.id;
    expect(made.data.kind).toBe("pickup");
    await svc.from("deal_pickups").insert({ deal_id: pickupDeal, code_nonce: "secret-nonce", giver_name: "Meera", giver_phone_e164: "+14085550100", address: "1 Example Street, San Jose", photo_paths: [photo()] });
    await svc.storage.from("pickup-photos").upload(photo(), Buffer.from("png"), { contentType: "image/png", upsert: true });
  });
  afterAll(async () => {
    await svc.storage.from("pickup-photos").remove([photo()]);
    await svc.from("circles").delete().eq("id", circleId);
  });
  const cols = "giver_name, giver_phone_e164, address, photo_paths";
  it("the giver's address is hidden until the deal is accepted, then only from outsiders", async () => {
    expect((await A.db.from("deal_pickups").select(cols).eq("deal_id", pickupDeal)).data).toEqual([]);
    const { error } = await svc.rpc("apply_deal_transition", { p_deal_id: pickupDeal, p_expected: "OFFERED", p_event: "accept", p_actor_id: B.id, p_actor_kind: "requester" });
    expect(error).toBeNull();
    expect((await A.db.from("deal_pickups").select(cols).eq("deal_id", pickupDeal)).data?.[0]?.address).toContain("San Jose");
    expect((await C.db.from("deal_pickups").select(cols).eq("deal_id", pickupDeal)).data).toEqual([]);
  });
  it("nobody can read the code's nonce, change the pickup, or open the photos directly", async () => {
    for (const u of [A, B]) {
      expect((await u.db.from("deal_pickups").select("code_nonce").eq("deal_id", pickupDeal)).error).not.toBeNull();
      expect((await u.db.from("deal_pickups").update({ address: "somewhere else" } as never).eq("deal_id", pickupDeal)).error).not.toBeNull();
      expect((await u.db.storage.from("pickup-photos").download(photo())).data).toBeNull();
    }
  });
  it("the item list follows the request: circle only", async () => {
    expect((await A.db.from("request_items").select("name").eq("request_id", pickupRequest)).data).toEqual([{ name: "AirPods" }]);
    expect((await C.db.from("request_items").select("name").eq("request_id", pickupRequest)).data).toEqual([]);
  });
  it("a pickup can never be public, and refusing is recorded against nobody", async () => {
    expect((await svc.from("requests").update({ visibility: "public" }).eq("id", pickupRequest)).error).not.toBeNull();
    const { data } = await svc.rpc("apply_deal_transition", { p_deal_id: pickupDeal, p_expected: "ACCEPTED", p_event: "refuse_item", p_actor_id: A.id, p_actor_kind: "traveller", p_patch: { cancel_reason: "sealed" } });
    expect(data).toMatchObject({ status: "CANCELLED", cancelled_by: null, cancel_reason: "sealed" });
  });
});

describe("hardening", () => {
  it("users cannot write through the profile_badges view", async () => {
    await B.db.from("profile_badges").delete().eq("user_id", A.id);
    expect((await svc.from("verifications").select("id").eq("user_id", A.id).eq("kind", "email")).data).toHaveLength(1);
  });
  it("users cannot probe whether two strangers share a circle or blocked each other", async () => {
    expect((await C.db.rpc("shares_circle", { a: A.id, b: B.id })).error).not.toBeNull();
    expect((await C.db.rpc("is_blocked", { a: A.id, b: B.id })).error).not.toBeNull();
  });
  it("users cannot backdate their consent log", async () => {
    const r = await B.db.from("consents").insert({ user_id: B.id, purpose: "marketing", granted: false, policy_version: "x", captured_at: "2020-01-01T00:00:00Z" });
    expect(r.error).not.toBeNull();
    expect((await B.db.from("consents").insert({ user_id: B.id, purpose: "marketing", granted: false, policy_version: "x" })).error).toBeNull();
  });
});

describe("problem reports and request photos", () => {
  it("what someone reports is hidden from everybody but them and moderators", async () => {
    const { data } = await svc.from("reports").insert({ reporter_id: A.id, target_kind: "user", target_id: B.id, reason: "other", details: "RLS report" }).select("id").single();
    const id = data?.id ?? "";
    const seen = async (u: TestUser) => (await u.db.from("reports").select("id").eq("id", id)).data?.length;
    expect([await seen(A), await seen(B), await seen(C)]).toEqual([1, 0, 0]);
    await A.db.from("reports").update({ status: "dismissed", resolution_note: "mine" }).eq("id", id);
    expect((await svc.from("reports").select("status, resolution_note").eq("id", id).single()).data).toEqual({ status: "open", resolution_note: null });
    await svc.from("reports").delete().eq("id", id);
  });
  it("photos follow the request, and only the server can add, remove or open them", async () => {
    const mine = await makeRequest(A.id, "circles");
    const path = `${mine.id}/rls.png`;
    expect((await svc.storage.from("request-photos").upload(path, Buffer.from("89504e470d0a1a0a", "hex"), { contentType: "image/png" })).error).toBeNull();
    await svc.from("request_photos").insert({ request_id: mine.id, storage_path: path });
    const rows = async (u: TestUser) => (await u.db.from("request_photos").select("id").eq("request_id", mine.id)).data?.length;
    expect([await rows(A), await rows(C)]).toEqual([1, 0]);
    expect((await A.db.from("request_photos").insert({ request_id: mine.id, storage_path: "x" })).error).not.toBeNull();
    for (const u of [A, C]) {
      await u.db.from("request_photos").delete().eq("request_id", mine.id);
      expect((await u.db.storage.from("request-photos").download(path)).data).toBeNull();
      await u.db.storage.from("request-photos").remove([path]);
    }
    expect(await rows(A)).toBe(1);
    expect((await svc.storage.from("request-photos").remove([path])).data).toHaveLength(1);
  });
});

describe("circles people start themselves", () => {
  let id = "";
  beforeAll(async () => {
    id = (await svc.from("circles").insert({ name: "RLS family", slug: `rls-family-${Date.now()}`, created_by: A.id }).select("id").single()).data?.id ?? "";
    await svc.from("circle_members").insert([{ circle_id: id, user_id: A.id, role: "owner" }, { circle_id: id, user_id: B.id, role: "member" }]);
  });
  afterAll(async () => { await svc.from("circles").delete().eq("id", id); });
  const role = async (u: TestUser) => (await svc.from("circle_members").select("role").eq("circle_id", id).eq("user_id", u.id).maybeSingle()).data?.role;

  it("only people in it can see it, its members or its link", async () => {
    expect((await B.db.from("circles").select("invite_code").eq("id", id)).data).toHaveLength(1);
    expect((await C.db.from("circles").select("invite_code").eq("id", id)).data).toEqual([]);
    expect((await C.db.from("circle_members").select("user_id").eq("circle_id", id)).data).toEqual([]);
  });
  it("nobody can add themselves, take it over, or remove someone without the server", async () => {
    expect((await C.db.from("circle_members").insert({ circle_id: id, user_id: C.id })).error).not.toBeNull();
    expect((await B.db.from("circle_members").update({ role: "owner" }).eq("circle_id", id).eq("user_id", B.id)).error).not.toBeNull();
    for (const [actor, target] of [[A, B], [B, A], [C, A]] as const) await actor.db.from("circle_members").delete().eq("circle_id", id).eq("user_id", target.id);
    expect([await role(A), await role(B)]).toEqual(["owner", "member"]);
  });
  it("even the person running it can't edit it directly, or start one Laao appears to have set up", async () => {
    await A.db.from("circles").update({ name: "Laao Support" }).eq("id", id);
    expect((await svc.from("circles").select("name").eq("id", id).single()).data?.name).toBe("RLS family");
    expect((await A.db.from("circles").insert({ name: "Mine", slug: `rls-mine-${Date.now()}` })).error).not.toBeNull();
  });
  it("closing or leaving it hides circle-only posts at once", async () => {
    const t = await makeTrip(A.id, "circles");
    const seen = async () => (await B.db.from("trips").select("id").eq("id", t.id)).data?.length;
    expect(await seen()).toBe(1);
    await svc.from("circles").update({ is_active: false }).eq("id", id);
    expect(await seen()).toBe(0);
    await svc.from("circles").update({ is_active: true }).eq("id", id);
    expect(await seen()).toBe(1);
    await svc.from("circle_members").delete().eq("circle_id", id).eq("user_id", B.id);
    expect(await seen()).toBe(0);
  });
});

describe("visibility", () => {
  it("circle-only posts are invisible to non-members and visible to members", async () => {
    const t = await makeTrip(A.id, "circles");
    expect((await C.db.from("trips").select("id").eq("id", t.id)).data).toEqual([]);
    const { data: circle } = await svc.from("circles").insert({ name: "RLS circle", slug: `rls-${Date.now()}` }).select("id").single();
    await svc.from("circle_members").insert([{ circle_id: circle?.id ?? "", user_id: A.id }, { circle_id: circle?.id ?? "", user_id: C.id }]);
    expect((await C.db.from("trips").select("id").eq("id", t.id)).data).toHaveLength(1);
    expect((await B.db.from("trips").select("id").eq("id", t.id)).data).toEqual([]);
    await svc.from("circles").delete().eq("id", circle?.id ?? "");
  });
  it("blocked users cannot see each other's posts", async () => {
    expect((await C.db.from("requests").select("id").eq("id", requestId)).data).toHaveLength(1);
    const blk = await B.db.from("blocks").insert({ blocker_id: B.id, blocked_id: C.id });
    expect(blk.error).toBeNull();
    expect((await C.db.from("requests").select("id").eq("id", requestId)).data).toEqual([]);
  });
});
