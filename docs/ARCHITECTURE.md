# Laao — Architecture (Phase 0 proposal)

Status: **PROPOSAL, awaiting approval.** Nothing here is built yet. Spec: `LAAO_SPEC.md`.
Phase tags: **[P1]** core marketplace · **[P2]** trust and money · **[P3]** growth and AI.
Tables marked [P2]/[P3] are designed now so Phase 1 migrations do not paint us into a corner,
but they are **created only in their phase** (schema after Phase 1 approval changes only via a migration proposal).

---

## 1. Principles

1. **Server is the only writer for anything that matters.** Deal status, matches, trust score, ratings reveal and
   notifications are written by server code using the service role, inside SQL functions that also write the audit row.
   Clients write directly (via RLS) only to rows they own that carry no trust value: own profile fields, own trips/requests
   while open, own notification prefs, own saved searches, own chat messages.
2. **Pure core, thin edges.** Matching, pricing/landed cost, trust score, customs meter, deal state machine and chat
   safety rules are pure TypeScript functions with no I/O. They get exhaustive Vitest tests. Server Actions load data,
   call the pure function, persist.
3. **Money in integer paise** (`bigint`), foreign prices in integer minor units + ISO currency. Never floats.
4. **Dates that users think of as days are `date` in IST** (arrival date, needed-by, purchase deadline).
   Instants are `timestamptz`. One helper module `src/lib/dates.ts` owns IST conversion; nothing else calls `new Date()` for
   calendar logic.
5. **Every external service behind an interface with a mock** (`src/server/providers/`). `*_PROVIDER=mock` is the default;
   the app runs end-to-end with zero accounts.
6. **Config is data.** Customs, duty, restricted items, city aliases, fees, categories are tables with
   `source_url`, `effective_from`, `needs_verification`; admin edits them; nothing legal is hardcoded.

---

## 2. Folder structure

```
laao/
├─ LAAO_SPEC.md · CLAUDE.md · README.md · .env.example
├─ docs/  ARCHITECTURE.md · PROGRESS.md · RESEARCH.md · BACKLOG.md · LEGAL_TODO.md
├─ messages/                      # next-intl catalogues: en.json, hi.json (kn/ta/te/ml/mr/bn/gu later)
├─ public/                        # icons, manifest icons, offline.html
├─ supabase/
│  ├─ config.toml                 # local stack; test OTP numbers; storage buckets
│  ├─ migrations/                 # 0001_extensions.sql, 0002_core.sql … (never edit an applied one)
│  └─ seed.sql                    # config tables only (customs, duty, categories, aliases, fees, restricted)
├─ scripts/
│  ├─ seed-sample.ts              # one example trip + one example request, is_sample = true
│  └─ run-cron.ts                 # local stand-in for Vercel Cron
├─ src/
│  ├─ app/
│  │  ├─ [locale]/
│  │  │  ├─ (auth)/sign-in, onboarding
│  │  │  ├─ (app)/                # bottom-tab shell (sidebar ≥1024px)
│  │  │  │  ├─ page.tsx           # Home
│  │  │  │  ├─ explore/ post/ post/trip/ post/request/
│  │  │  │  ├─ trips/[id]/ requests/[id]/
│  │  │  │  ├─ deals/ deals/[id]/ deals/[id]/chat/
│  │  │  │  ├─ profile/ u/[id]/ circles/ circles/[id]/ join/[code]/
│  │  │  │  ├─ notifications/ settings/ settings/notifications/ settings/privacy/
│  │  │  ├─ admin/                # role-gated layout
│  │  │  ├─ legal/[slug]/         # terms, privacy, prohibited-items, customs, safety, payments, community
│  │  │  └─ from/[country]/to/[city]/   # [P3] corridor SEO pages
│  │  ├─ api/
│  │  │  ├─ cron/[job]/route.ts   # CRON_SECRET-protected
│  │  │  ├─ push/subscribe/route.ts
│  │  │  ├─ webhooks/razorpay/route.ts   # [P2]
│  │  │  ├─ webhooks/flight/route.ts     # [P2] if provider pushes
│  │  │  └─ og/[kind]/[id]/route.tsx     # [P3] share cards
│  │  ├─ manifest.ts · sw.ts (service worker built separately) · sitemap.ts · robots.ts
│  ├─ components/
│  │  ├─ ui/                      # shadcn primitives, restyled to Laao tokens
│  │  └─ laao/                    # RouteLine, CorridorMap, LandedCostCard, DealTimeline, TrustBadge, AllowanceMeter…
│  ├─ i18n/                       # next-intl routing + request config
│  ├─ lib/                        # money.ts (paise, ₹ Indian grouping), dates.ts (IST), zod helpers, cn()
│  └─ server/
│     ├─ actions/                 # Server Actions, one file per area; each: auth → zod parse → domain → persist
│     ├─ db/                      # supabase clients (user, service), typed queries, generated types
│     ├─ matching/                # filters.ts, score.ts, reasons.ts, run.ts (+ *.test.ts)
│     ├─ deals/                   # machine.ts (pure transitions), handover.ts, service.ts
│     ├─ pricing/                 # landedCost.ts, rewardSuggestion.ts, fees.ts
│     ├─ customs/                 # allowance.ts (meter), duty.ts, restricted.ts
│     ├─ trust/                   # score.ts (breakdown), recompute.ts
│     ├─ safety/                  # chatRules.ts (P1 rules), classifier.ts [P3]
│     ├─ notifications/           # events.ts, dispatch.ts (dedupe, prefs, channels)
│     ├─ linkPreview/             # SSRF-safe fetch + OG/JSON-LD parse
│     ├─ jobs/                    # expireOffers, autoCancelUnpurchased, nightlyRematch, revealRatings …
│     └─ providers/               # interfaces + mock + live implementations (§6)
├─ tests/
│  ├─ rls/                        # Vitest against local Supabase, real JWTs per test user
│  └─ e2e/                        # Playwright, 390×844
└─ package.json · biome.json or eslint · tsconfig.json · vitest.config.ts · playwright.config.ts
```

Lint: **ESLint (next/core-web-vitals) + Prettier**, because that is what `create-next-app` ships and what a solo
maintainer will find documented everywhere. (Biome is an option; not chosen to stay conventional.)

---

## 3. Database schema

Conventions: `id uuid primary key default gen_random_uuid()`, `created_at timestamptz default now()`,
`updated_at` via trigger. Enums as Postgres enums. Money `_paise bigint`. All FKs to users reference `profiles(id)`
(= `auth.users.id`) with `on delete set null` where history must survive account deletion, `cascade` where the row is
pure personal data.

### 3.1 Helper SQL functions (all `stable`, `security definer`, `search_path = ''`)

| Function | Returns true when |
|---|---|
| `is_admin()` | `auth.jwt() ->> 'app_role' = 'admin'` (claim set by a custom access-token hook from `user_roles`) |
| `shares_circle(a uuid, b uuid)` | a and b are both active members of at least one circle |
| `is_blocked(a uuid, b uuid)` | either user blocked the other |
| `deal_party(d uuid)` | `auth.uid()` is the deal's traveller or requester |
| `deal_unlocked(d uuid)` | deal_party(d) and deal status ∈ {ACCEPTED, PURCHASED, IN_TRANSIT, LANDED, DELIVERED, COMPLETED, DISPUTED} (and was accepted, for REFUNDED/CANCELLED after acceptance → see §3.7) |
| `can_see_post(owner uuid, visibility)` | owner = auth.uid(), or (visibility = 'public' or shares_circle(owner, auth.uid())) and not is_blocked(owner, auth.uid()) |

### 3.2 Identity and trust

| Table | Key columns | Notes |
|---|---|---|
| **profiles** | id (= auth.users.id), display_name, avatar_path, home_city_id → cities, locale ('en'\|'hi'…), bio, trust_score int 0–100, trust_breakdown jsonb, deals_completed int, avg_rating numeric(2,1), rating_count, response_rate numeric, median_response_minutes int, on_time_purchase_rate numeric, onboarded_at, deleted_at, is_sample bool | No phone/email here. Public card fields only. |
| **profile_contacts** | user_id PK → profiles cascade, phone_e164, whatsapp_e164, email | **Separate table so RLS can hide contacts row-wide.** Filled from auth on sign-up. |
| **user_roles** | user_id, role ('admin'\|'moderator') | Read only by the access-token hook and admins. |
| **verifications** | user_id, kind ('phone'\|'email'\|'id'\|'flight'\|'circle'), status ('pending'\|'verified'\|'failed'\|'revoked'), verified_name, provider, provider_ref, verified_at, expires_at, meta jsonb | **Never** Aadhaar number or document image. `meta` holds only non-identifying data (e.g. flight trip_id). |
| **circles** | name, slug, kind ('email_domain'\|'invite'), email_domain, invite_code (random 10 chars), description, created_by, is_active | |
| **circle_members** | circle_id, user_id, role ('member'\|'owner'), joined_via ('invite'\|'email'), verified_email_domain, joined_at | unique(circle_id, user_id) |
| **blocks** | blocker_id, blocked_id, created_at | unique pair |
| **reports** | reporter_id, target_kind ('user'\|'trip'\|'request'\|'message'\|'deal'), target_id, reason enum, details, status ('open'\|'actioned'\|'dismissed'), resolved_by, resolution_note | A stopped deal's report is linked from the `dispute` event (`payload.report_id`). A circle is reported as the person running it, with `circle:<id>` on the first line of details. |

### 3.3 Reference / config (admin-editable; readable by all signed-in users unless noted)

| Table | Key columns |
|---|---|
| **countries** | code (ISO-2) PK, name, currency, slug ('usa') |
| **cities** | id, country_code, name, slug, iata (nullable), lat, lng, metro_id (self-ref; BLR metro groups Bengaluru) |
| **city_aliases** | city_id, alias (lower-case: 'bangalore', 'bengaluru', 'blr'), source |
| **categories** | slug, name_key (i18n), default_weight_kg numeric, duty_rate_id, carry_risk ('low'\|'fragile'\|'high_value') |
| **customs_rules** | rule_key ('free_allowance_resident', 'free_allowance_foreign_tourist', 'laptop_extra', 'no_pooling'…), passenger_class, value_paise, conditions jsonb, description, **source_url, effective_from, effective_to, needs_verification** |
| **duty_rates** | category_slug, rate_bp (basis points), cess_bp, description, **source_url, effective_from, needs_verification** (all seeded `true`, placeholder) |
| **restricted_items** | pattern (keyword or regex), category_slug nullable, level ('prohibited'\|'restricted'), reason_key, **source_url, effective_from, needs_verification** |
| **fx_rates** | date, base ('INR'), quote ('USD'…), rate numeric(18,8), source; unique(date, quote) |
| **fees_config** | effective_from, fee_pct_bp (1000 = 10%), fee_min_paise (9900), applies_in_phase1 bool | see Open Question 3 |

### 3.4 Marketplace

| Table | Key columns | Notes |
|---|---|---|
| **trips** | traveller_id, direction ('inbound'\|'outbound'), from_country, from_city_id, to_country ('IN' for inbound), to_city_id, arrival_date date, departure_date date nullable, flight_number nullable, spare_weight_kg numeric(4,1), categories text[], max_item_value_paise, handover_options text[] ('airport'\|'meetup'\|'courier'), passenger_class ('resident_or_indian_origin'\|'foreign_tourist'), note, visibility ('public'\|'circles'), status ('open'\|'full'\|'closed'\|'cancelled'), return_of_trip_id nullable (return leg), is_sample | Allowance class self-declared on the trip (OQ 6). |
| **requests** | requester_id, title, product_url, image_url (from link), category_slug, quantity, price_minor bigint, price_currency, price_inr_paise (snapshot at post), fx_rate_date, india_price_paise nullable, reward_paise, from_country nullable (NULL = Any), deliver_city_id, needed_by date nullable, est_weight_kg, accepts_duty bool, notes, restricted_level ('none'\|'restricted') , restricted_reason, visibility, status ('open'\|'matched'\|'fulfilled'\|'closed'\|'cancelled'), is_sample | Prohibited items never reach the table (blocked in the action). |
| **request_photos** | request_id, storage_path, position | bucket `request-photos` |
| **matches** | trip_id, request_id, score int, reasons jsonb (array of `{key, params}` for i18n), computed_at, notified_traveller_at, notified_requester_at, is_stale bool | unique(trip_id, request_id) |
| **saved_searches** | user_id, kind ('trips'\|'requests'), filters jsonb, alert bool, last_alerted_at | |

### 3.5 Deals

| Table | Key columns | Notes |
|---|---|---|
| **deals** | trip_id, request_id, traveller_id, requester_id, initiated_by ('traveller'\|'requester'), status deal_status, agreed_reward_paise, item_value_paise (request price, replaced by receipt total once PURCHASED), payment_mode ('pay_on_handover' [P1] \| 'escrow' [P2]), fee_paise, purchase_deadline date, offer_expires_at, accepted_at, purchased_at, in_transit_at, landed_at, delivered_at, completed_at, cancelled_by, cancel_reason, counter_rounds int | **Exactly one open deal per (trip, request)**: partial unique index where status not in terminal states. Status changes only via `apply_deal_transition()`. |
| **offers** | deal_id, round int (1 = opening offer, 2–4 = counters), by_user_id, reward_paise, message, created_at | Max 3 counters → round ≤ 4 (check constraint). |
| **deal_events** | deal_id, seq int, from_status, to_status, event ('offer'\|'counter'\|'accept'…\|'system_expire'), actor_id nullable (NULL = system), payload jsonb, created_at | **Append-only**: no UPDATE/DELETE policy for anyone; a trigger raises on update/delete even for service role. |
| **handover_codes** | deal_id PK, nonce bytea, attempts int, locked_until, used_at, expires_at | Code = HMAC(HANDOVER_CODE_SECRET, deal_id‖nonce) → 6 digits. **Plain code never stored.** Shown to requester by a server action that recomputes it. 5 wrong attempts → 15-min lock. |
| **request_items** | request_id, position, name, quantity, value_paise | Pickup requests only: the list the traveller checks at the door. |
| **deal_pickups** | deal_id PK, giver_name, giver_phone_e164, address, code_nonce, attempts, locked_until, checklist, photo_paths, collected_at, return_requested_at | One per pickup deal (`deals.kind = 'pickup'`). Photos in the private bucket `pickup-photos`. Giver details erased 7 days after the deal ends. Behind `PICKUPS_ENABLED`. |
| **receipts** | deal_id, uploaded_by, storage_path (bucket `receipts`, private), total_minor, currency, merchant, purchased_on date, ai_check jsonb [P2] | |
| **ratings** | deal_id, rater_id, ratee_id, stars 1–5, tags text[], comment, created_at, revealed_at | unique(deal_id, rater_id). revealed_at set for both when both exist, or by job 7 days after DELIVERED. |
| **messages** | deal_id, sender_id, body, image_path (bucket `chat-images`), quick_reply_key, safety_flags jsonb, read_at, created_at | Realtime publication on this table. |

### 3.6 Notifications

| Table | Key columns |
|---|---|
| **notifications** | user_id, event, title_key, body_params jsonb, link, read_at, dedupe_key (unique per user), created_at |
| **notification_prefs** | user_id, event, channel ('inapp'\|'push'\|'email'\|'whatsapp'), enabled, digest bool; PK(user_id, event, channel) |
| **push_subscriptions** | user_id, endpoint (unique), p256dh, auth, user_agent, created_at |
| **notification_deliveries** | notification_id, channel, status, provider_ref, error, attempted_at (server-only; for debugging) |

### 3.7 Money [P2]

| Table | Key columns |
|---|---|
| **payout_accounts** | user_id, provider ('razorpay'), linked_account_id, status, activated_at (no bank numbers stored) |
| **payments** | deal_id, provider_order_id, provider_payment_id, amount_paise, status, idempotency_key unique |
| **transfers** | payment_id, deal_id, linked_account_id, amount_paise, on_hold bool, status, provider_transfer_id, idempotency_key unique |
| **refunds** | payment_id, deal_id, amount_paise, reason, initiated_by, status, provider_refund_id, idempotency_key unique |
| **disputes** | deal_id, opened_by, reason, status ('open'\|'resolved'), resolution ('release'\|'refund'\|'partial'), refund_paise, resolved_by, resolved_at |
| **dispute_evidence** | dispute_id, uploaded_by, storage_path (bucket `evidence`), note |
| **webhook_events** | provider, event_id unique, signature_ok, payload jsonb, processed_at |

Invariant (enforced by trigger + test): an INSERT/UPDATE of `status` on payments, transfers or refunds must reference
a `deal_events.id` written in the same transaction (`deal_event_id not null`).

### 3.8 Privacy and compliance

| Table | Key columns |
|---|---|
| **consents** | user_id, purpose ('account'\|'marketing'\|'whatsapp'\|'kyc'\|'location'…), granted bool, policy_version, captured_at, ip_hash, user_agent. **Append-only** (log) |
| **data_requests** | user_id, kind ('export'\|'delete'\|'correct'), status, requested_at, completed_at, artifact_path |
| **incident_log** | detected_at, kind, severity, description, affected_count, reported_to_board_at, notified_users_at, created_by (admin only) |
| **audit_admin** | admin_id, action, target_kind, target_id, before jsonb, after jsonb, created_at (config edits and moderation) |

Account deletion: delete `profile_contacts`, push subs, saved searches, notifications, avatar & photo files; set
`profiles` to `display_name = 'Deleted user'`, clear bio/avatar, set `deleted_at`; delete `auth.users`. Deals, events,
ratings stats, payments keep rows with user FKs nulled → anonymised transaction records. Message bodies of finished
deals are deleted; open-dispute deals are held until resolution (see LEGAL_TODO #6).

### 3.9 Storage buckets

| Bucket | Read | Write |
|---|---|---|
| avatars | public | owner path `uid/*` |
| request-photos | signed-in (mirrors request visibility via signed URLs from server) | request owner |
| receipts | deal parties + admin (signed URL, 10 min) | traveller of that deal |
| chat-images | deal parties + admin | deal parties |
| evidence [P2] | dispute parties + admin | dispute parties |

### 3.10 RLS policies

RLS **enabled and forced on every table**. Default deny. `service_role` bypasses RLS and is used only in server code
(never shipped to the browser). Policies below are for the `authenticated` role; `anon` has no access except
corridor-page aggregates via a security-definer function [P3].

| Table | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| profiles | any signed-in (public card fields; deleted rows hidden) | — (trigger on auth signup) | own row, whitelisted columns only (column grants: display_name, avatar_path, home_city_id, locale, bio) | — |
| profile_contacts | own; or counterparty where exists deal with deal_unlocked; admin | — (trigger) | own | — |
| user_roles | admin | admin | admin | admin |
| verifications | own; others see via `profile_badges` view (kind + status only) | — (server) | — | — |
| circles | active circles (name, kind) to signed-in; invite_code only to members | — (admin/server) | owner/admin | admin |
| circle_members | members of the same circle; own rows | — (server, after invite/email check) | — (server: who runs it) | own; the person running it removes others through the server |
| blocks | own (blocker) | own | — | own |
| reports | own; admin | own (reporter = uid) | admin | — |
| config tables | signed-in | admin | admin | admin |
| trips / requests | `can_see_post(owner, visibility)` and not sample-hidden; admin | owner = uid (status forced 'open') | owner while status in ('open','full'), cannot change owner/is_sample | — (soft cancel via status) |
| request_photos | same as parent request | request owner | — | request owner |
| matches | trip owner or request owner | — (server) | — | — |
| saved_searches | own | own | own | own |
| deals | deal_party | — (server action via `create_deal()` definer fn) | — (`apply_deal_transition()` only) | — |
| offers | deal_party | — (server) | — | — |
| deal_events | deal_party; admin | — (server fn) | **nobody** | **nobody** |
| handover_codes | nobody (server only) | — | — | — |
| request_items | whoever can see the request | — (server) | — | — |
| deal_pickups | deal_unlocked(deal_id), never code_nonce or attempts | — (server) | — (server) | — |
| receipts | deal_party where status ≥ PURCHASED; admin | traveller of deal (server) | — | — |
| ratings | rater; ratee when revealed_at not null; public aggregates via profiles | rater = uid and deal COMPLETED-eligible (server) | — | — |
| messages | deal_unlocked(deal_id); admin (moderation, disputes) | sender = uid and deal_unlocked and not is_blocked | own row: only read_at by the *recipient* via `mark_read()` fn | — |
| notifications | own | — (server) | own (read_at only, via column grant) | own |
| notification_prefs / push_subscriptions | own | own | own | own |
| payments/transfers/refunds/payout_accounts [P2] | deal_party / own; admin | — (server) | — | — |
| disputes / evidence [P2] | dispute parties; admin | deal_party | admin | — |
| consents | own; admin | own | — | — |
| data_requests | own; admin | own | admin | — |
| incident_log / audit_admin / webhook_events | admin | — (server) | — | — |

**Contact unlock rule**: phone/WhatsApp appear only via `profile_contacts`, whose SELECT policy requires a deal in an
unlocked state between the two users. Chat also scans for phone numbers before acceptance (offer messages are the only
pre-accept text and are scanned and masked).

RLS tests (`tests/rls/`, a reviewing subagent checks the policies before Phase 1 sign-off):
contacts hidden before ACCEPTED and visible after; non-parties cannot read messages, receipts, offers, deal_events;
users cannot update/delete other users' trips, requests, profiles; nobody can update/delete deal_events;
circle-only posts invisible to non-members; blocked users cannot see each other's posts or message; non-admin cannot
write config tables.

---

## 4. Deal state machine

Pure module `src/server/deals/machine.ts` is the source of truth: `transition(deal, event, actor, now) → {next, effects} | Error`.
SQL function `apply_deal_transition(deal_id, from, to, event, actor, payload)` re-checks `from` matches current status
(optimistic concurrency), updates `deals`, and inserts `deal_events` in one transaction. A test asserts the SQL allowed-
transition table equals the TS table.

```mermaid
stateDiagram-v2
    [*] --> OFFERED: offer (traveller) / invite (requester)
    OFFERED --> OFFERED: counter (other side, max 3)
    OFFERED --> ACCEPTED: accept (side that did not make latest offer)
    OFFERED --> DECLINED: decline
    OFFERED --> CANCELLED: withdraw (maker of latest offer)
    OFFERED --> EXPIRED: 48 h no answer (system)
    ACCEPTED --> PURCHASED: receipt uploaded (traveller)
    ACCEPTED --> CANCELLED: either side / no receipt by deadline (system)
    PURCHASED --> IN_TRANSIT: departed (traveller P1 / flight data P2)
    IN_TRANSIT --> LANDED: landed (traveller P1 / flight data P2)
    LANDED --> DELIVERED: correct handover code (traveller enters)
    DELIVERED --> COMPLETED: both rated, or 7 days after delivery (system)
    ACCEPTED --> DISPUTED: open dispute
    PURCHASED --> DISPUTED: open dispute
    IN_TRANSIT --> DISPUTED: open dispute
    LANDED --> DISPUTED: open dispute
    DELIVERED --> DISPUTED: open dispute (within 48 h)
    DISPUTED --> COMPLETED: admin: release
    DISPUTED --> REFUNDED: admin: refund / partial refund
    CANCELLED --> REFUNDED: P2 refund settled (if paid)
    DECLINED --> [*]
    EXPIRED --> [*]
    COMPLETED --> [*]
    REFUNDED --> [*]
```

Effects (side-effects returned by the pure function, executed by the service): on ACCEPTED → set purchase_deadline
(trip departure − 3 days, or arrival − 3 days if no departure date; never in the past → min today+1), create handover
code, add item value to trip allowance meter, unlock contacts, open chat, notify. On CANCELLED from ACCEPTED+ →
release allowance, apply cancellation to trust inputs (cancelling party), [P2] refund per matrix. On DELIVERED →
mark code used, start 7-day rating window.

Phase 1 jobs without a scheduler dependency: offer expiry and deadline auto-cancel are **also applied lazily** when a
deal is read, so correctness does not depend on cron; `/api/cron/*` (Vercel Cron, local `scripts/run-cron.ts`) sweeps
the rest, re-runs matching nightly and reveals ratings.

---

## 5. Domain modules (pure, unit-tested)

### 5.1 Matching (`src/server/matching/`)
Hard filters (each its own exported function + tests): corridor (request.from_country null = Any, else = trip.from_country);
destination same metro (`cities.metro_id`, aliases normalised at input); `trip.arrival_date ≤ request.needed_by`
(same day passes); `trip.arrival_date ≥ today IST`; spare weight ≥ est weight × qty (minus weight already committed in
accepted deals); item value ≤ trip max; remaining allowance ≥ item value unless `accepts_duty`; restricted level ≠
prohibited and category ∈ trip.categories (empty = any); owner ≠ owner; not blocked; visibility allows each to see the other.

Score 0–100 = weighted sum of normalised components (weights in `fees_config`-like `matching_weights` constant, tuned later):
reward per kg 25 · deadline buffer 20 · traveller trust 20 · requester trust 10 · traveller response rate 10 ·
circle overlap 10 · handover fit 5. Reasons are i18n keys with params, e.g.
`{key:'lands_before', params:{days:6}}` → "lands 6 days before your deadline".

Candidate SQL pre-filter (indexed: trips(to metro, arrival_date), requests(deliver metro, status)) feeds the pure
filters. Runs on create/update of trip or request (server action, after commit) and nightly. Notification dedupe: at most
one match notification per request per IST day unless needed_by ≤ 7 days away or reward ≥ 1.5× suggested.

### 5.2 Pricing
- `landedCost(request, fees, dutyRates, allowanceLeft)` → item INR + reward + platform fee + est. duty (only on value
  above allowance, only if accepts_duty) vs India price → `{savingPaise, savingPct, cheaper: boolean}`. When not
  cheaper the card says so plainly.
- `rewardSuggestion(itemValue, weight, corridor, daysToDeadline, corridorAcceptedRewards[])` → `{low, high, flag:
  'low'|'ok'|'high'}`. Rule-based: base % of value banded by value, + per-kg component, + urgency multiplier, blended
  with corridor median of accepted deals when ≥5 exist.
- Fee: `max(fee_pct × reward, fee_min)`; shown on every price surface.

### 5.3 Customs (`src/server/customs/`)
Allowance meter per trip = `customs_rules` allowance for trip.passenger_class (effective on arrival_date) − Σ item_value of
ACCEPTED…DELIVERED deals on that trip. Laptop extra handled as a separate slot (one item with category 'laptop').
Warn before accept if it would exceed. Every surface shows "Estimate. Not legal advice." with source link.

### 5.4 Trust score v1 (0–100, clamped)
Starts at 10. Phone verified +10 · email +5 · ID +15 [P2] · in a circle Laao set up +10 (circles people start don't count) · flight verified on a trip +5 [P2] ·
completed deals +3 each (max +21) · avg rating ≥4.5 with ≥3 ratings +10 (≥4.0: +5; <3.0: −10) · on-time purchase rate
≥90% +5 · account age ≥90 days +5 · dispute lost −15 each · cancelled after accept −5 each (last 180 days).
Stored with breakdown rows `{key, points}`; the profile shows them and "what raises it". Recomputed on relevant events.

### 5.5 Chat safety rules (P1)
Regex/keyword rules (en + hi + Hinglish): advance-payment pressure (UPI, "pay advance", "send to my friend", GPay/PhonePe
handles, `@ybl`/`@okaxis` VPAs), phone numbers before acceptance (masked), URLs whose domain is a lookalike of payment
brands (edit-distance check against an allow-list). Outcome: `warn` banner to recipient + `safety_flags` stored;
never silently drop messages. Rules live in `src/server/safety/rules.ts` with a test fixture per rule.

### 5.6 Link autofill
Server-only fetch: http(s) only; resolve DNS and reject private/loopback/link-local ranges (SSRF); 5 s timeout; 1 MB cap;
no cookies; honest User-Agent "LaaoBot". Parse JSON-LD `Product`/`Offer`, then OpenGraph. Any failure → empty result and
the form stays manual, with no error shown.

---

## 6. Provider interfaces (`src/server/providers/`)

Each has `types.ts` (interface), `mock.ts`, live implementation(s), and `index.ts` choosing by env var.
Mocks are deterministic and controllable from tests (e.g. `mockFlight.setStatus(flight, 'LANDED')`).

```ts
// fx.ts
interface FxProvider { getDailyRates(date: IsoDate): Promise<Record<CurrencyCode, number>>; } // INR per 1 unit
// live: Frankfurter (ECB, free, no key) — confirm INR coverage; cached daily in fx_rates

// email.ts
interface EmailProvider { send(msg: { to: string; subject: string; html: string; text: string; tag: string }): Promise<{ id: string }>; }
// live: SMTP (local Supabase Inbucket in dev; production SMTP vendor TBD — OQ 1)

// push.ts
interface PushProvider { send(sub: PushSubscription, payload: PushPayload): Promise<'sent' | 'gone'>; } // web-push + VAPID, free

// whatsapp.ts
interface WhatsAppProvider { sendTemplate(to: E164, template: string, params: string[], lang: 'en' | 'hi'): Promise<{ id: string }>; } // P1 mock only

// notifier.ts — composes the above; owns prefs, dedupe, channel fan-out
interface Notifier { notify(userId: UserId, event: NotificationEvent, data: EventData): Promise<void>; }

// linkPreview.ts
interface LinkPreviewProvider { fetch(url: string): Promise<ProductPreview | null>; } // live = own SSRF-safe fetcher

// payment.ts  [P2]
interface PaymentProvider {
  createOrder(i: { dealId; amountPaise; idempotencyKey }): Promise<{ orderId; checkout: CheckoutParams }>;
  ensureLinkedAccount(i: { userId; name; email; phone }): Promise<{ accountId; onboardingUrl?: string }>;
  createHeldTransfer(i: { paymentId; accountId; amountPaise; idempotencyKey }): Promise<{ transferId }>;
  releaseTransfer(i: { transferId; idempotencyKey }): Promise<void>;
  reverseTransfer(i: { transferId; amountPaise; idempotencyKey }): Promise<void>;
  refund(i: { paymentId; amountPaise; idempotencyKey }): Promise<{ refundId }>;
  verifyWebhook(rawBody: string, signature: string): boolean;
  parseWebhook(rawBody: string): PaymentWebhookEvent;
}

// kyc.ts  [P2]
interface KycProvider {
  startDigiLocker(i: { userId; redirectUrl }): Promise<{ sessionId; url }>;
  getResult(sessionId: string): Promise<{ status: 'verified' | 'failed' | 'pending'; verifiedName?: string; providerRef: string }>;
} // returns NO Aadhaar number, NO document

// flight.ts  [P2]
interface FlightProvider {
  lookup(flightNumber: string, date: IsoDate): Promise<FlightInfo | null>; // origin/dest IATA, sched times
  status(flightNumber: string, date: IsoDate): Promise<FlightStatus>;      // scheduled|departed|landed|cancelled + times
}

// llm.ts  [P3]
interface LlmProvider { extract<T>(i: { task: LlmTask; input: string | ImageInput; schema: ZodType<T>; model: 'fast' | 'smart' }): Promise<T>; }
```

SMS OTP is not our provider: Supabase Auth sends it. Locally `supabase/config.toml` sets `[auth.sms.test_otp]` fixed codes
for test numbers, so sign-in works with no SMS account.

---

## 7. Route map

| Route | Purpose | Auth |
|---|---|---|
| `/` | Home: your deals → best matches → corridors map | signed-in (signed-out: landing + sign-in CTA) |
| `/sign-in`, `/onboarding` | Phone OTP / Google; 3-step onboarding | — |
| `/explore` | Trips/Requests tabs, filters, sort, save search | signed-in |
| `/post`, `/post/trip`, `/post/request` | Choose and post (earnings preview / landed-cost card) | signed-in |
| `/trips/[id]`, `/requests/[id]` | Detail, matches with reasons, make offer / invite, allowance meter (owner) | signed-in, visibility |
| `/deals`, `/deals/[id]` | Deal list; timeline, offers/counters, receipt, handover code, rating | parties |
| `/deals/[id]/chat` | Realtime chat, quick replies, report/block | parties, unlocked |
| `/profile`, `/u/[id]` | Own / public profile, badges, trust breakdown | signed-in |
| `/circles`, `/circles/[id]`, `/join/[code]` | Circles list and start one, detail (invite, members, leave, close), invite landing. Sign-in returns to an invite | signed-in |
| `/notifications` | Inbox | own |
| `/settings`, `/settings/notifications`, `/settings/privacy` | Language, theme; channel prefs; consents, export, delete account | own |
| `/legal/[slug]` | terms, privacy, prohibited-items, customs, safety, payments, community (DRAFT banners) | public |
| `/admin`, `/admin/moderation`, `/admin/config/[table]`, `/admin/metrics`, `/admin/disputes` [P2] | Admin v1 | admin claim |
| `/from/[country]/to/[city]` [P3] | Server-rendered corridor SEO page | public |
| `POST /api/push/subscribe` | Store push subscription | signed-in |
| `GET /api/cron/[job]` | expire-offers, auto-cancel, rematch, reveal-ratings, fx-refresh, digests | `CRON_SECRET` |
| `POST /api/webhooks/razorpay` [P2] | Payment events (signature + idempotent) | signature |
| `GET /api/og/[kind]/[id]` [P3] | Share-card images | public |

Locales: next-intl with `localePrefix: 'as-needed'` → English at `/…`, Hindi at `/hi/…`.
Most mutations are Server Actions; API routes exist only for cron, webhooks, push and OG images.

---

## 8. Frontend notes

- **Design tokens** in CSS variables (paper, sea, ink, magenta, contour, night) mapped into Tailwind theme; shadcn
  components restyled to these so nothing looks templated. Overpass via `next/font` (self-hosted at build, 400 + 800,
  latin + latin-ext; Devanagari fallback: Noto Sans Devanagari, self-hosted, loaded only for `hi`).
- **Corridor map** is a hand-built inline SVG of India with CSS-animated dashed magenta routes (`stroke-dashoffset`),
  no map library, respects `prefers-reduced-motion`. Keeps Home under the 170 KB JS budget.
- Server Components by default; client components only for forms, chat, realtime and the map's interactivity.
  TanStack Query only for chat and deal-status realtime caches.
- Service worker: precache app shell + offline page; network-first for pages; push handler. Built with Serwist
  (or hand-written SW if Serwist conflicts with the Next version — decided in Phase 1, no paid service either way).
- Images: `next/image`, WebP/AVIF, sizes capped to displayed width. Product images found by link autofill are
  downloaded server-side (same SSRF guard), resized to WebP and stored in `request-photos`, never hot-linked, so we
  need no open remote-image pattern.

---

## 9. Environment variables (`.env.example` lists names only)

| Name | Phase | Notes |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | P1 | |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | P1 | local values printed by `supabase start` |
| `SUPABASE_SERVICE_ROLE_KEY` | P1 | server only |
| `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED` | P1 | shows "Continue with Google"; the client ID and secret live only in the Supabase dashboard |
| `CRON_SECRET` | P1 | |
| `HANDOVER_CODE_SECRET` | P1 | 32+ random bytes |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | P1 | generated locally, free |
| `EMAIL_PROVIDER` (`mock`\|`smtp`), `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | P1 | |
| `FX_PROVIDER` (`mock`\|`frankfurter`), `FX_API_URL` | P1 | |
| `WHATSAPP_PROVIDER` (`mock`\|`meta`), `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET` | P1 mock / P2 live | |
| `PAYMENT_PROVIDER` (`mock`\|`razorpay`), `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID` | P2 | |
| `KYC_PROVIDER` (`mock`\|`setu`\|`cashfree`\|`hyperverge`\|`decentro`), `KYC_API_BASE`, `KYC_CLIENT_ID`, `KYC_CLIENT_SECRET` | P2 | |
| `FLIGHT_PROVIDER` (`mock`\|`aeroapi`\|`aviationstack`), `FLIGHT_API_KEY` | P2 | |
| `LLM_PROVIDER` (`mock`\|`anthropic`), `ANTHROPIC_API_KEY`, `LLM_MODEL_FAST`, `LLM_MODEL_SMART` | P3 | model names only from env |
| `INBOUND_EMAIL_SECRET`, `INBOUND_EMAIL_DOMAIN` | P3 | forwarded tickets |

---

## 10. Seed data

- `supabase/seed.sql`: countries, cities + aliases + metros (8 metros: Bengaluru, Mumbai, Delhi NCR, Hyderabad, Chennai,
  Kochi, Pune, Kolkata), categories, `customs_rules` (Baggage Rules 2026, `needs_verification = true` until checked
  against the gazette), `duty_rates` (placeholders, `needs_verification = true`), restricted items (from the CBIC
  prohibited/restricted lists, each with source URL), fees_config.
- `scripts/seed-sample.ts`: one trip and one request that fit each other. Every row and profile has `is_sample = true` and
  the UI shows a SAMPLE pill. It started as 40 trips and 80 requests, which hid the real posts and confused new people.
  Runs only on localhost or the project named in `LAAO_DEV_PROJECT_REF`.
