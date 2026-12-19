# LAAO_SPEC.md — Claude Code build brief

Save this file as `LAAO_SPEC.md` in an empty folder, open Claude Code in that folder, and paste the kickoff prompt from the bottom of this file.

## Objective

Build Laao, a mobile-first web app (installable PWA) that matches people flying into India with people who want something bought abroad and brought home, and makes every deal safe, fast and visibly cheaper than buying in India. Ship in phases. Each phase must be production-quality and fully working before the next one starts.

Why phases: earlier apps in this space (Grabr, PiggyBee, Airfrov, KVEST, CarryMates) did not fail for lack of features. They failed on three things: (1) far fewer travellers than shoppers, (2) trust and payment problems, (3) unfair or confusing pricing. Every feature below targets one of those three. A flawless app with 15 features beats a half-working one with 60.

## Context (carry forward)

* A single-page prototype exists: trips board, requests board, auto-matching on route + deadline, WhatsApp contact buttons, ₹75k customs flag. It validated the matching logic. Do not port its code. Rebuild properly.
* The owner is a software engineer maintaining this alone: code must be conventional, readable and documented.
* Launch market: travellers flying into Indian metros from USA, UK, UAE, Singapore, Canada, Australia and Europe. Currency INR. Most users are on Android phones on 4G.

## Hard constraints — never break these

* Build ONLY the current phase. Anything outside it goes into `docs/BACKLOG.md`, never into code.
* NEVER commit secrets. All keys come from env vars; keep `.env.example` with names only.
* Every external service (payments, KYC, flight data, WhatsApp, email, SMS, LLM, FX rates) sits behind an interface in `src/server/providers/` with a working mock used in dev and tests. The whole app MUST run end-to-end with zero paid accounts.
* NEVER store Aadhaar numbers or ID document images. Store only verification status, verified name, provider reference ID and timestamp.
* NEVER show a user's phone number or WhatsApp to anyone before both sides accept a deal.
* The platform NEVER holds user money in its own bank account. Money moves only through the payment provider's split/hold features.
* Customs values, duty rates and restricted items live in database config tables with `source_url`, `effective_from` and `needs_verification`, never hardcoded. Show "Not legal advice" wherever they appear.
* TypeScript strict, no `any` in app code. Zod validation on every server input.

## Stack (use this; ask before changing anything)

* Next.js (latest stable, App Router, Server Actions) + TypeScript + Tailwind CSS + shadcn/ui
* Supabase: Postgres, Auth (phone OTP + Google), Storage (receipts, photos, avatars), Realtime (chat, deal status). Row Level Security on EVERY table.
* SQL migrations in repo (Supabase CLI). Zod, React Hook Form, TanStack Query where client caching helps.
* next-intl: English + Hindi at launch; strings structured for Kannada, Tamil, Telugu, Malayalam, Marathi, Bengali, Gujarati later.
* PWA: manifest, offline shell, install prompt, web push.
* Tests: Vitest (unit), Playwright (e2e at 390×844 mobile viewport).
* pnpm. Deploy target Vercel + Supabase: make it deployable, do not deploy.

## Product spec

### Identity and trust

* Sign-in: phone OTP (primary), Google (secondary). Onboarding ≤3 screens: name, home city, language, optional photo.
* Profile: verification badges (phone, email, ID, flight, circle), trust score, deals completed, response time, ratings, member since.
* Trust score 0–100 from verifications, completed deals, ratings, on-time purchase rate, disputes lost, account age. Show users the breakdown ("+15 ID verified") and what raises it.
* Circles: private communities verified by work/college email domain or invite link. Users post to "Public" or "My circles only". Circles are the go-to-market wedge: launch inside companies and colleges where trust already exists.

### Trips (traveller side)

* Post a trip in under 30 seconds: from (country, city/airport), to (Indian city/airport), arrival date, spare weight (kg), categories willing to carry, max item value, handover options (airport arrivals, meetup in home city, courier), note. Flight number optional in Phase 1, verified in Phase 2.
* Earnings preview before posting: "4 open requests on this route · up to ₹9,200 in rewards". This is the main traveller-acquisition lever. Make it the most prominent thing on the trip form.
* Return leg: after an inbound trip is posted, offer to post the outbound leg (India → abroad) for NRIs who want Indian items. Every round trip becomes two supply legs.

### Requests (shopper side)

* Post in under 45 seconds: paste a product link OR type the item; quantity; price in source currency (auto-converted to INR with a daily FX rate); Indian price (optional, used for savings); reward offered; from country or "Any"; deliver-to city; needed-by date (optional); photos; notes (colour, size, model).
* Link autofill: fetch Open Graph / structured data server-side to prefill title, image and price for the user to confirm. If blocked, fall back to manual entry silently.
* Landed-cost card (the shopper "wow"): item price + reward + platform fee + estimated duty (if over allowance) vs Indian price → "You save ₹18,400 (19%)". If it is NOT cheaper, say so plainly.
* Reward suggestion: recommended range from item value, weight, route, urgency and accepted deals on that corridor. Flag rewards that are unusually high or low.
* Restricted-item check on every request (rules table + category/keyword match in Phase 1, LLM classifier in Phase 3). Block prohibited items; warn on restricted ones with the reason.

### Matching engine (`src/server/matching/`)

* Hard filters: corridor match (origin country, or Any); destination same city or same metro (configurable `city_aliases` + radius, e.g. Bengaluru = Bangalore = BLR); trip arrival ≤ needed-by; spare weight ≥ estimated item weight; item value ≤ traveller's max; traveller's remaining duty-free allowance ≥ item value (unless the requester accepted paying duty); item not prohibited; not the same user; neither blocked the other; trip in the future.
* Score 0–100 and rank by: reward per kg, buffer before deadline, both trust scores, traveller response rate, circle overlap, handover distance.
* Every match shows plain-English reasons: "Same route · lands 6 days before your deadline · ID verified · 3 deals done".
* Re-run on every trip/request create or update and nightly. Dedupe notifications.
* Unit tests for every filter and edge case: all dates are IST calendar dates; city aliases; Any-country; allowance exhaustion; same-day deadline.

### Customs allowance meter

* Per trip, track the total value of accepted items against the traveller's allowance. Seed `customs_rules` with the Baggage Rules 2026 (effective 2 Feb 2026): ₹75,000 for residents and tourists of Indian origin arriving by air or sea; ₹25,000 for foreign tourists; one new laptop extra for passengers aged 18+; allowances cannot be pooled across family members. Include source URLs.
* Warn the traveller before they accept an item that pushes them over. Estimated duty uses a configurable `duty_rates` table seeded with placeholder rates flagged `needs_verification = true`.

### Deals (core flow)

* One state-machine module with exhaustive tests: `OFFERED → ACCEPTED → PURCHASED → IN_TRANSIT → LANDED → DELIVERED → COMPLETED`, plus `DECLINED, CANCELLED, EXPIRED, DISPUTED, REFUNDED`. Every transition writes an append-only `deal_events` row.
* Either side starts: traveller offers on a request, or requester invites a traveller. Counter-offers on reward, max 3 rounds.
* ACCEPTED: contact details unlock, chat opens, purchase deadline set (default 3 days before departure).
* PURCHASED: traveller uploads a receipt photo (private bucket); requester sees it.
* IN_TRANSIT / LANDED: manual in Phase 1, automatic from flight data in Phase 2.
* DELIVERED via handover code: the requester's app shows a 6-digit code; the traveller enters it at handover. Single-use, expires 7 days after landing, rate-limited.
* COMPLETED: both rate each other (1–5 stars + tags + optional text). Ratings are revealed only when both submit, or after 7 days.
* Offers expire after 48 h unanswered. ACCEPTED deals with no receipt by the purchase deadline auto-cancel (auto-refund in Phase 2).
* Timeline UI like a food-delivery tracker, with a timestamp on each step.

### Chat

* Realtime 1:1 chat per deal: images, read receipts, quick replies ("Bought it!", "Landed", "Where should we meet?").
* Safety layer: warn on off-platform payment pressure ("pay advance on UPI", "send to my friend's account"), phone numbers shared before acceptance, and lookalike payment links. Rules in Phase 1, LLM in Phase 3.
* Report and block from inside the chat.

### Payments (Phase 2)

* Razorpay. Requester pays item price + reward + platform fee at ACCEPTED. Use Razorpay Route: traveller = Linked Account; transfer created with settlement on hold; released on DELIVERED; reversed on refund. Confirm with Razorpay whether this use case also needs RazorpayX Escrow+, and keep everything behind `PaymentProvider` so the implementation can switch.
* Traveller payout onboarding only when they accept their first paid deal, never at signup.
* Platform fee configurable, default 10% of reward with a ₹99 minimum, always shown upfront.
* Refund matrix by state and by who cancelled. Disputes: either side opens one, uploads evidence, admin resolves; funds stay held until resolved.
* Phase 1 fallback: clearly labelled "Pay on handover" mode, handover code still required.
* Idempotency keys on every money operation; verified webhook signatures; no money movement without a `deal_events` row.

### Verification (Phase 2)

* ID: DigiLocker consent flow through an aggregator (Setu, Cashfree, HyperVerge or Decentro) behind `KycProvider`.
* Flight: verify flight number + date exist and match the route via `FlightProvider` (FlightAware AeroAPI or Aviationstack; mock in dev). Live status drives IN_TRANSIT/LANDED and notifications ("Rohan's flight landed at BLR, 23:40").
* AI receipt check: merchant, total, date and item compared with the request; mismatches flagged to the requester.
* Work/college email verification for circles (magic link).

### Notifications

* Channels behind `Notifier`: in-app inbox, web push, email, WhatsApp (Meta WhatsApp Cloud API, template messages). Users choose channels per event.
* Events: new match, offer, counter, accepted, purchase reminders (48 h and 24 h before deadline), receipt uploaded, flight departed/landed, handover reminder, payout released, rating request, saved-search hit.
* Max one match notification per request per day unless urgency or reward is high; daily digest option.

### Discovery

* Home: "Your deals" status cards first, then best matches for you, then a live corridors map (animated dashed routes into Indian cities with counts).
* Explore: filter by corridor, city, date window, category, reward; sort by match score, reward or date. Saved searches with alerts ("Tell me when someone flies USA → Bangalore before 20 Jan").
* Corridor SEO pages, server-rendered: `/from/usa/to/bangalore` with live counts, typical rewards, savings examples and customs basics.
* Share cards: auto-generated OG images for trips and requests ("Flying Dubai → Mumbai on 4 Jan · 3 kg free") for WhatsApp and Instagram, with the referral code embedded.

### AI features (Phase 3 unless noted; behind `LlmProvider`, Claude API; model names in env vars, a cheap fast model for extraction)

* Natural-language posting: "Need AirPods Pro from US in Bangalore by Jan 20, will pay 2k" → prefilled request form.
* Ticket parsing: upload a ticket PDF/screenshot or forward the confirmation email to a per-user address → prefilled trip with flight number.
* Restricted-item classifier with a one-line explanation.
* Chat scam detection (upgrade of the rules layer).
* Weight estimate from product title/category.
* Every AI output is a suggestion the user confirms. NEVER auto-submit.

### Admin (`/admin`, role-gated)

* Moderation queue: reported users, posts and messages; restricted-item flags.
* Disputes console: deal timeline, chat transcript, receipts, evidence; actions release / refund / partial refund / ban.
* Config editors: customs_rules, duty_rates, restricted_items, city_aliases, fees.
* Metrics: DAU; trips, requests, matches and deals per corridor; traveller:shopper ratio (north-star health metric); match→deal conversion; time-to-first-match; GMV; take; dispute rate.

### Safety and legal pages

* Handover safety guide, prohibited-items list, customs basics, how payments are protected, community rules.
* Terms and Privacy Policy aware of the DPDP Act 2023 and DPDP Rules 2025: purpose-specific consent capture, consent log, data export, account deletion (hard-delete PII, keep anonymised transaction records), incident log. Mark all legal text DRAFT for lawyer review.

### Design and UX bar

* Mobile-first. Bottom tab bar: Home · Explore · Post (+) · Deals · Profile. Sidebar layout on desktop.
* Visual identity (carried from the prototype): route-map feel. Overpass (headings 800, body 400); paper #fbfbf2, sea #bfe3ee, ink #13242e, route magenta #d6127e, contour brown #a8551b for warnings; dashed magenta route lines as the signature motif. Full dark mode (night #0d1c24).
* Every core flow one-handed; tap targets ≥44 px; inputs 16 px (no iOS zoom).
* Optimistic UI for offers, chat and status changes; skeleton loaders; every empty state names the next action.
* Performance: Lighthouse mobile ≥90 Performance and ≥95 Accessibility on Home, Explore and Request detail; Home initial JS ≤170 KB gzip; usable on throttled 4G.
* WCAG 2.2 AA; core flow tested with keyboard and screen reader.
* Copy: short, plain Indian English; ₹ with Indian digit grouping (1,10,000); dates like "12 Jan".

### Data model (minimum — propose the full schema in Phase 0)

profiles, verifications, circles, circle_members, trips, requests, request_photos, matches (score, reasons jsonb), offers, deals, deal_events (append-only), messages, receipts, ratings, reports, blocks, notifications, notification_prefs, saved_searches, payments, transfers, refunds, disputes, customs_rules, duty_rates, restricted_items, city_aliases, fx_rates, fees_config, consents, data_requests, incident_log.

* RLS: public trip/request fields readable by signed-in users; contact fields only by counterparties of an ACCEPTED-or-later deal; messages and receipts only by deal parties; admin via role claim.
* Write RLS tests against local Supabase.

## Phases and acceptance criteria

### Phase 0 — Plan (no app code)

1. Read this file fully.
2. Research with a subagent, max 15 minutes of web search: current peer-to-peer crowdshipping apps (Grabr, PiggyBee, Airfrov, Backpack, Drazex, AirWayBill) and the top complaints in their app-store and Trustpilot reviews. Write `docs/RESEARCH.md` (one page max): top 10 complaints → which spec item addresses each. Gaps go to `docs/BACKLOG.md` with one-line rationale. Do NOT add them to scope.
3. Write `docs/ARCHITECTURE.md`: folder structure, full DB schema with RLS policies, deal state machine (Mermaid), provider interfaces, route map, env var list.
4. Write `CLAUDE.md` (conventions, commands) and `docs/PROGRESS.md` (phase checklists).
5. List open questions, max 8.

STOP. Wait for approval.

### Phase 1 — Core marketplace (launchable inside circles, pay-on-handover)

Scope: auth + onboarding, profiles, trust score v1, circles, trips (with earnings preview), requests (link autofill, landed-cost card, rule-based reward suggestion, restricted-item rules), matching engine with reasons, explore + saved searches, offers/counters, deal state machine (manual transit states), receipt upload, handover code, ratings, realtime chat with rules-based safety layer, in-app + web push + email notifications (WhatsApp mocked), customs meter, admin v1 (moderation, config editors, metrics), legal and safety pages, en + hi, PWA, seed script (40 trips and 80 requests across 8 corridors, all marked SAMPLE).

Done when ALL are true:

* [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass with zero errors.
* [ ] Playwright e2e passes at 390×844: user A signs up and posts a trip → user B posts a matching request → both see the match with reasons → offer → counter → accept → chat → receipt upload → mark landed → handover code → both rate → deal COMPLETED.
* [ ] RLS tests prove: contact info hidden before ACCEPTED; non-parties cannot read messages or receipts; users cannot edit other users' rows.
* [ ] Matching unit tests cover every hard filter and the listed edge cases.
* [ ] Lighthouse targets met on Home, Explore and Request detail.
* [ ] Runs locally with only local Supabase + mocks; `.env.example` complete; README gives a 5-minute setup.

STOP. Report: what's done, test summary, Playwright screenshots of 6 key screens, known gaps.

### Phase 2 — Trust and money

Scope: Razorpay Route with settlement hold, traveller payouts, refund matrix, disputes console, DigiLocker KYC via aggregator, flight verification + live-status automation, AI receipt check, trust score v2, live WhatsApp notifications, scheduled jobs (offer expiry, deadline auto-cancel + refund, flight polling).

Done when ALL are true:

* [ ] e2e with mocked providers covers: pay → hold → deliver → release; cancel → refund; dispute → partial refund.
* [ ] Webhook signature verification and idempotency are tested.
* [ ] No money path exists without a `deal_events` audit row (test enforces it).

STOP and report.

### Phase 3 — Growth and AI

Scope: natural-language posting, ticket/email parsing, LLM restricted-item classifier, LLM chat safety, weight estimation, return-leg flow (India → abroad corridors), referral program, share cards, corridor SEO pages, notification digests, Kannada/Tamil/Telugu.

Done when ALL are true:

* [ ] Each AI feature has a mock plus an eval set of 20 cases with ≥90% pass on structured extraction.
* [ ] Corridor pages score ≥95 Lighthouse SEO.
* [ ] Referral attribution is tested end to end.

STOP and report.

## Working rules for Claude Code

* Think carefully before starting each phase. Plan in `docs/PROGRESS.md` and tick items as you finish them.
* Use subagents for the Phase 0 research, for writing e2e tests, and for reviewing RLS policies, so their output stays out of the main context.
* Work only inside this repo. Commit locally after each completed item with a clear message. NEVER push.
* After each completed item print: ✅ [item] — [files]
* If the same test still fails after 3 fix attempts, stop and explain instead of looping.
* Stop and ask before: adding any paid service or SDK not listed here; changing the stack; deleting files you did not create in this session; changing the schema after Phase 1 is approved (write a migration proposal first); anything that touches a remote database or deploys; relaxing any hard constraint.
* Do not invent legal, customs or duty facts. Anything uncertain gets `needs_verification = true` and an entry in `docs/LEGAL_TODO.md`.

## Kickoff prompt (paste into Claude Code)

```
Read LAAO_SPEC.md completely. Execute Phase 0 only, then stop and wait for my approval.
```

## Next sessions (start a fresh session for each phase)

```
Read CLAUDE.md, LAAO_SPEC.md and docs/PROGRESS.md. Execute Phase 1. Stop at its acceptance checklist and report.
```

```
Read CLAUDE.md, LAAO_SPEC.md and docs/PROGRESS.md. Execute Phase 2. Stop at its acceptance checklist and report.
```

```
Read CLAUDE.md, LAAO_SPEC.md and docs/PROGRESS.md. Execute Phase 3. Stop at its acceptance checklist and report.
```
