# Progress

## Phase 0 — Plan ✅ (awaiting approval)

- [x] Spec read; saved as `LAAO_SPEC.md`
- [x] Research (subagent) → `docs/RESEARCH.md`, gaps → `docs/BACKLOG.md`
- [x] `docs/ARCHITECTURE.md`: folders, schema + RLS, state machine, providers, routes, env vars
- [x] `CLAUDE.md`, `docs/PROGRESS.md`, `docs/LEGAL_TODO.md`
- [x] Open questions (in the Phase 0 report)
- [x] **Owner approval** (20 Dec 2026)

### Phase 0 decisions (owner did not answer the open questions; these defaults apply until changed)

1. SMS OTP: local Supabase test OTPs only. Production SMS vendor + DLT deferred (LEGAL_TODO #12).
2. Circles in P1: invite link only, as the spec phases it. Email-domain join stays in Phase 2.
3. Platform fee in P1: ₹0, shown as "Free during beta" (`fees_config.applies_in_phase1 = false`). Fee logic still built and tested.
4. Business entity: not needed for P1; blocks Phase 2 payments.
5. Allowance class: traveller self-declares per trip; no date of birth stored.
6. Sample corridors: USA→Bengaluru, USA→Hyderabad, UK→Delhi, UAE→Mumbai, UAE→Kochi, Singapore→Chennai, Canada→Delhi, Australia→Bengaluru.
7. Hindi: drafted by the agent, flagged for native-speaker review (BACKLOG).
8. Region: Mumbai (ap-south-1) noted for deployment; nothing is deployed.

## Phase 1 — Core marketplace (pay on handover)

Foundation
- [ ] Next.js + TS strict + Tailwind + shadcn scaffold; ESLint/Prettier; Vitest; Playwright (390×844)
- [ ] Laao design tokens, Overpass self-hosted, light/dark, app shell (bottom tabs / desktop sidebar)
- [ ] next-intl en + hi, `as-needed` prefix
- [ ] Supabase local: migrations for P1 tables, RLS on all, helper functions, storage buckets, seed.sql config
- [ ] Provider interfaces + mocks: fx, email, push, whatsapp, notifier, linkPreview
- [ ] `src/lib/money.ts`, `src/lib/dates.ts` with tests

Identity and trust
- [ ] Phone OTP (test OTPs locally) + Google (optional); onboarding ≤3 screens; consent capture
- [ ] Profiles, badges, public profile; `profile_contacts`
- [ ] Trust score v1 with breakdown + tests
- [ ] Circles: create (admin), invite link join, circle-only visibility

Marketplace
- [ ] Trips: post form with earnings preview, allowance class, return-leg prompt
- [ ] Requests: link autofill (SSRF-safe), FX conversion, landed-cost card, reward suggestion, restricted-item check
- [ ] Matching engine: hard filters, score, reasons + unit tests for every filter and edge case
- [ ] Explore: filters, sort, saved searches with alerts
- [ ] Customs allowance meter + over-limit warning

Deals
- [ ] State machine module + exhaustive tests; `apply_deal_transition()`; deal_events append-only
- [ ] Offers / counters (max 3) / accept / decline / withdraw / 48 h expiry
- [ ] Receipt upload (private bucket); manual in-transit / landed
- [ ] Handover code (HMAC, single use, 7-day expiry, rate limit)
- [ ] Blind ratings, reveal on both or 7 days; COMPLETED
- [ ] Deal timeline UI; purchase-deadline auto-cancel

Chat and notifications
- [ ] Realtime chat: images, read receipts, quick replies
- [ ] Rules-based safety layer + tests; report and block
- [ ] Notifier: in-app inbox, web push, email (WhatsApp mock); prefs per event/channel; dedupe
- [ ] Cron routes + local runner

Admin, legal, PWA
- [ ] Admin v1: moderation queue, config editors (with audit), metrics
- [ ] Legal and safety pages (DRAFT), privacy settings: consent log, data export, account deletion
- [ ] PWA: manifest, offline shell, install prompt, push
- [ ] Sample seed script (40 trips / 80 requests / 8 corridors, SAMPLE)

Acceptance
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` clean
- [ ] Playwright full-deal e2e at 390×844
- [ ] RLS tests (contacts, messages, receipts, cross-user edits) — reviewed by subagent
- [ ] Matching tests cover every hard filter and edge case
- [ ] Lighthouse mobile: Home, Explore, Request detail ≥90 perf / ≥95 a11y; Home JS ≤170 KB gz
- [ ] README 5-minute setup; `.env.example` complete
- [ ] Report with 6 screenshots and known gaps

## Phase 2 — Trust and money

- [ ] Razorpay Route behind PaymentProvider: order, held transfer, release, reverse, refund
- [ ] Traveller payout onboarding at first paid deal
- [ ] Refund matrix; disputes + evidence + admin console
- [ ] DigiLocker KYC via aggregator (KycProvider)
- [ ] Flight verification + live status → IN_TRANSIT / LANDED
- [ ] AI receipt check; trust score v2; live WhatsApp templates
- [ ] Scheduled jobs: offer expiry, deadline auto-cancel + refund, flight polling
- [ ] Acceptance: money e2e (3 flows), webhook signature + idempotency tests, deal_events audit invariant test

## Phase 3 — Growth and AI

- [ ] NL posting, ticket/email parsing, LLM restricted-item classifier, LLM chat safety, weight estimate (each: mock + 20-case eval ≥90%)
- [ ] Return-leg flow (India → abroad)
- [ ] Referrals (attribution e2e), share cards (OG), corridor SEO pages (Lighthouse SEO ≥95)
- [ ] Notification digests; Kannada, Tamil, Telugu
