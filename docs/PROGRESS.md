# Progress

## Phase 0 — Plan ✅ (approved 20 Dec 2026)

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

### Phase 1 deviations (decided 20–25 Dec 2026)

- **Hosted Supabase dev project instead of local Supabase.** Docker can't be installed on the owner's machine. The owner chose a free hosted project, used only for test and sample data. Scripts refuse any remote DB other than `LAAO_DEV_PROJECT_REF`. `scripts/db.ts` applies migrations without the Supabase CLI and uses the CLI's history table. `pnpm db:check` validates the migrations offline in PGlite.
- **Email sign-in code is the working sign-in path in dev.** The code is created by Supabase Auth (admin generateLink) and delivered through our EmailProvider; the mock writes it to `dev_outbox`. Phone OTP is built but switched off until an SMS provider and DLT registration are in place (LEGAL_TODO #12). Google sign-in is not wired (optional in the spec; in BACKLOG).
- **Stricter than ARCHITECTURE §3.10:**
  - Trips, requests, messages and ratings are written only by server actions (zod + restricted check + safety scan), never directly by clients.
  - Circles are visible to members only.
  - `is_admin()` reads `user_roles` directly; there is no JWT access-token hook.
- **RLS hardening:** migration `…0010` applies the subagent review findings. Not done: moderators can still read all messages (needed for the moderation queue), and SAMPLE posts are shown with a pill rather than hidden.

Foundation
- [x] Next.js 16 + TS strict + Tailwind 4 + hand-styled primitives; ESLint/Prettier; Vitest; Playwright (390×844)
- [x] Laao design tokens, Overpass self-hosted, light/dark, app shell (bottom tabs / desktop sidebar)
- [x] next-intl en + hi, `as-needed` prefix (Hindi machine-drafted; native review in BACKLOG)
- [x] Migrations for P1 tables, RLS enabled and forced on all, helper functions, storage buckets, realtime, seed.sql. Validated offline; **not yet applied to the hosted project**
- [x] Provider interfaces + mocks: fx, email, push, whatsapp, linkPreview, plus the notifier
- [x] `src/lib/money.ts`, `src/lib/dates.ts` with tests

Identity and trust
- [x] Email code (+ phone OTP behind a flag); onboarding in 3 screens; consent capture
- [x] Profiles, badges, public profile; `profile_contacts`
- [x] Trust score v1 with breakdown, "what raises it" and tests
- [x] Circles: create (admin), invite-link join, circle-only visibility

Marketplace
- [x] Trips: post form with earnings preview, allowance class; return leg shown as "coming soon" (the flow itself is Phase 3)
- [x] Requests: link autofill (SSRF-safe), FX conversion, landed-cost card, reward suggestion, restricted-item check
- [x] Matching engine: hard filters, score, reasons, unit tests for every filter and edge case
- [x] Explore: filters, sort, saved searches with alerts
- [x] Customs allowance meter + over-limit warning

Deals
- [x] State machine module + exhaustive tests; `apply_deal_transition()`; deal_events append-only; SQL/TS parity test
- [x] Offers / counters (max 3) / accept / decline / withdraw / 48 h expiry (applied lazily and by cron)
- [x] Receipt upload (private bucket); manual in-transit / landed
- [x] Handover code (HMAC, single use, 7-day expiry, 5 tries then a 15-min lock)
- [x] Blind ratings, revealed when both rate or after 7 days; COMPLETED
- [x] Deal timeline UI; purchase-deadline auto-cancel

Chat and notifications
- [x] Realtime chat (+ 5 s poll fallback): images, read receipts, quick replies
- [x] Rules-based safety layer + tests; report and block
- [x] Notifier: in-app inbox, web push (VAPID), email (WhatsApp mock); prefs per event/channel; dedupe
- [x] Cron routes + local runner (`pnpm cron`), `vercel.json` schedules

Admin, legal, PWA
- [x] Admin v1: moderation queue, config editors (with audit log), metrics
- [x] Legal and safety pages (DRAFT), privacy settings: consent log, data export, account deletion
- [x] PWA: manifest, icons, hand-written service worker (offline shell, push), install prompt
- [x] Sample seed script (40 trips / 80 requests / 8 corridors, SAMPLE)

Acceptance (run 25 Dec 2026 against the hosted dev project)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` clean (679 unit tests)
- [x] Playwright full-deal e2e at 390×844 passes (`tests/e2e/full-deal.spec.ts`, ~1.4 min)
- [x] RLS tests (contacts, messages, receipts, cross-user edits, + hardening) pass 25/25; policies reviewed by a subagent
- [x] Matching tests cover every hard filter and edge case
- [ ] **NOT MET — Lighthouse mobile ≥90 perf.** Measured on the production build, signed in (`tests/perf/lighthouse.ts`):
  Home 75 / Explore 77 / Request detail 81. Accessibility is 100 on all three, and Home JS is 166.5 KB gzip (≤170 ✓).
  Remaining cost:
  - Server data latency. This machine is ~180 ms per round trip from Supabase Mumbai, and Home needs ~4 sequential trips.
  - Hydration on a slow test machine (Lighthouse CPU benchmark 754).
  - Next step: re-measure on a Vercel `bom1` preview next to the DB (needs deploy approval), then cut client Links/hydration if still under 90.
- [x] README 5-minute setup; `.env.example` complete
- [x] Report with 6 screenshots (`tests/e2e/screenshots/`) and known gaps

Fixes made during acceptance:
- Explicit Data API grants (new Supabase projects don't auto-grant).
- Sign-in accepts 6–10 digit codes.
- Quick-reply-only chat messages are allowed.
- The handover-code input is uncontrolled, so digits typed before hydration are kept.
- Match notifications are batched (nightly rematch 240 s → 16 s).
- Performance:
  - The corridor-map animation is finite.
  - `getClaims()` replaces Auth round trips.
  - Only client message namespaces are sent to the browser.
  - Reference data is cached for 10 min.

### UI redesign (26 Dec 2026, branch `ui-redesign`)

The owner found the first UI generic. Rebuilt around real route maps; rules in `docs/DESIGN.md`.
- Checked: full-deal e2e, 750 unit tests, lint, types; no horizontal overflow on 14 screens at 360–1920 px; accessibility 100.
- Lighthouse performance on this laptop swings with free memory: 69/65/62, then 85/84/82 on the same build (75/77/81 before the redesign).
  Still under the 90 target.
- **Missed in Phase 1:** photo upload on requests. The table and private bucket exist, but there is no upload field and no photo is shown.
  Images found by link autofill are not shown either.

### Going live on Cloudflare (26 Dec 2026)

The owner chose Cloudflare Workers over Vercel (stack change approved). Built with vinext 1.4, which is in beta. `next dev/build/start` still work.
- Checked on Cloudflare's runtime (workerd), locally: full-deal e2e, early typing, scheduled jobs, real SMTP to Resend's test address.
- Landing page CPU is about 75 ms on this laptop against the free plan's 10 ms, so plan on Workers Paid ($5/month).
- Fixed on the way: the live FX source has no AED (derived from the dollar peg); a live site refuses the secrets published in this repo,
  mock email and mock rates; sign-in codes are limited per visitor; forms keep what was typed before the page was ready.
- **Test site:** https://laao-test.malviyaayush2609.workers.dev (practice database, hidden from search, no scheduled jobs).
  Publish it with `pnpm test-site:deploy <address>`. Full-deal e2e passes there (`E2E_BASE_URL=… pnpm e2e`), and 60 of 60 page loads worked
  on the free plan.
- **Correction:** chat was reported as realtime in Phase 1, but only the 5-second fallback worked: the channel joined before the login was
  attached, so RLS withheld every message. Fixed; messages now arrive in 0.2–0.5 s on the test site, with a test in `tests/rls`.
- Not checked: link autofill with real shops from Workers, Lighthouse on the deployed site, heavier traffic on the free plan.

### Pick up and bring (26 Dec 2026, branch `pickup`)

The owner approved `docs/proposals/pickup-and-bring.md`, including its database change (migration 0013).
- Collect something already bought from a person abroad: circle-only, up to ₹25,000 and 5 items, no medicine, food, cosmetics or liquids.
- The traveller opens it, ticks four checks, adds 2 photos and enters a code from the giver. They can refuse at the door or give it back,
  and neither affects their trust score. The giver's details are erased 7 days after the deal ends.
- **Off unless `PICKUPS_ENABLED=true`.** On for the practice app and the test site. Keep it off on the live site until a lawyer answers
  `docs/LEGAL_TODO.md` #13.
- Fixed on the way: joining a circle now re-checks the matches of trips and requests already posted.
- Fixed on the way: a button tapped before the page's JavaScript arrived did nothing, seen on the test site with Accept and Join circle.
  `src/lib/early-tap.ts` now holds the tap and repeats it once.
- `pnpm practice` plays both sides of a pickup and prints an invite link to its practice circle.
- **The free Cloudflare plan is not enough for the public.** Measured on the test site: 824 of 1,014 requests used more than the plan's 10 ms
  of processing (median 16 ms, slowest 323 ms), and 9 were stopped with `exceededCpu`. People see a 503 page. The live site needs Workers Paid.
  Again on 28 Dec 2026 with the friends-ready version: median 18 ms over 1,105 requests, so no heavier than before. 42 pages opened one after
  another were all fine, but one person tapping quickly for over a minute, straight after a busier test, had 7 of 21 pages and 4 of 13 photos
  stopped (error 1102).
- Fixed on the way: a request that fails before reaching the app shows a message instead of replacing the page; a tap still counts if the
  person leaves straight away; a deal both people have rated completes even if that step was cut off; a form choice made at the moment
  the page became ready was undone.
- The test site now keeps Cloudflare request logs, which include visitors' IP addresses. The live site doesn't.
- Publishing reloads pages that are open at that moment (vinext does this when versions differ). Publish at quiet times.
- Known risk: Cloudflare's filter can wrongly block a photo upload. Seen once; see `docs/BACKLOG.md`.
- Not done: Hindi text needs a native check.
- The test site has no scheduled jobs, so the 7-day erasure doesn't run there. Use made-up addresses on it.

### Circles anyone can start (27 Dec 2026, branch `circles`)

The owner approved this after pick up and bring, which works only inside a circle. No database change was needed.
- Anyone can start a circle (up to 5 at a time, 200 people each), send the link on WhatsApp, remove someone, make a new link, or close it.
  Removing someone also changes the link. If the person running it leaves or deletes their account, the longest-standing member takes over.
- **Circles people start don't raise the trust score.** Only ones an admin sets up do; otherwise anyone could gain 10 points in two taps.
  The practice circle no longer counts either. Scores already stored update the next time they are recalculated.
- Fixed on the way: someone who opened an invite link without an account landed on the home page after signing up, and the invite was lost.
- Fixed on the way: "DELETE" typed, or stars picked, before the page was ready was lost. An early 2-star rating would have been sent as 5.
- An offer on a circle-only post now checks that both people still share an open circle.
- Laao does not check who is in a circle people start, and the join page says so. Names can't include "Laao".
- Checked: `tests/e2e/circles.spec.ts`, 4 new access tests in `tests/rls`, no overflow on 22 screens at 360–1920 px.
- Not done: see `docs/BACKLOG.md` (joining alerts, reporting a circle, renaming). Hindi text needs a native check.

### Continue with Google (27 Dec 2026, branch `google-sign-in`)

Email codes reach only the owner until a domain is verified in Resend, so the owner asked for Google sign-in.
- `/api/auth/google` starts it, `/api/auth/callback` finishes it. Invites survive the trip, and Google's name fills in the first onboarding step.
- The button is hidden unless `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED=true`.
- Checked with a stand-in for Google (`tests/e2e/google.spec.ts`) on Next.js and on Cloudflare's runtime.
- On for the practice app and the test site. The owner signed in with a real Google account on the test site (27 Dec 2026).
- Google's screen names the Supabase address, not Laao, until there is a domain and Google has checked the brand.

### Fewer examples, and a guide (27 Dec 2026, branch `guide`)

The owner found the example posts confusing and asked for one or two, plus a how-to page.
- `pnpm seed:sample` adds one trip and one request. It spares Priya, and any example person a real person has a deal with.
- 23 trips and 16 requests on the practice database were leftovers from `tests/rls`, whose clean-up now removes posts too.
- `/guide` ("How Laao works"): five steps each for shopping, carrying and pickups, one worked example, six common questions.
  Readable without an account. Linked from the landing page, the top bar, the sidebar, settings, and home until your first deal.
- The pickup steps show only when `PICKUPS_ENABLED=true`. The Hindi needs a native check, like the rest.

### Redesign from zero: The Bag (27 Dec 2026, branch `redesign-zero`)

The owner rejected two earlier redesigns as reskins, then picked The Bag from three from-zero directions. Rules are in `docs/DESIGN.md`.
- Every screen was laid out again: landing, home, explore, posting, trips, requests, deals, chat, pickups, circles, profile, settings,
  notifications, sign-in, joining, guide, legal, admin, loading, error, not-found, offline page and app icon.
- No change to server code, database, routes or dependencies. Two small display changes: once an item is collected, "I've departed" now comes
  before "I can't fly", and admin tables are listed by name.
- Checked on a production build: 1,059 unit tests, 34 access tests, 9 browser tests; 46 pages in light, dark and Hindi with no axe (WCAG AA) faults
  left, no overflow at 360 to 1920 px, touch targets 44 px. Lighthouse mobile: home 89, explore 87, request 89; accessibility 100.
  Not run: the Google sign-in stand-in and practice-partner tests (each needs its own server). Hindi needs a native check, like the rest.
- Not used any more, waiting for the owner's yes to delete: `world-map.tsx`, `route-strip.tsx`, `icons.tsx`, `public/maps`, the Overpass font
  package, and the `/design-preview` page.

### Ready for friends and family (27 Dec 2026, branch `friends-ready`)

The owner approved four things needed before people they know use it. No database change and no new dependency.
- **Something went wrong.** Either person can stop an accepted deal, up to 48 hours after handover, with a reason and a few words. The other person sees them.
  An admin decides in Moderation: mark it done, or call it off, always with a note both people read. Calling it off puts the request back up.
  What was written sits in `reports`, not in the permanent deal history, so deleting an account erases it.
- **Photos on a request.** Up to 3, added while posting or on the request page while it's open. Each is redrawn on the phone first, which drops
  the place and time hidden inside phone photos. Anyone who can see the request can see them.
- **Circles.** Whoever runs one is told when someone joins, and members can report it. Requests can be reported too.
- **Home.** One thing to do next, large. Then "You're bringing", "Coming to you" and three suggestions at most.
- Admins get an alert for every report. **Nobody has the admin role on the practice database yet, so these alerts reach no one until someone does.**
- Fixed: the welcome page offered only Hindi, even in Hindi, so there was no way back to English. Every signed-out page now has one switch
  (`language-link.tsx`) that keeps you on the same page. Settings reloads the page in the new language. Test: `tests/e2e/language.spec.ts`.
- Fixed on the way: names and titles people type were put into emails without being made safe first.
- New guard test: text used in the browser must be on the list that is sent there (`src/i18n/client-namespaces.ts`).
- Checked: 1,131 unit tests, 36 access tests, 10 browser tests including `tests/e2e/problem.spec.ts`; 48 pages with no axe faults in light and in dark Hindi;
  no overflow at 360 to 1920 px. Not run: the Google stand-in and practice-partner tests. New Hindi needs a native check.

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
