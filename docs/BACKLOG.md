# Backlog (out of current scope; never build without approval)

| Item | Rationale | Source |
|---|---|---|
| Show the refund timeline on every paid deal ("refund to your card within 5–7 working days") | Slow refunds and wallet-only refunds are the top complaint | RESEARCH #1 |
| Support response-time promise + simple ticket inbox for users | Support that never answers is the #2 complaint; admin moderation alone does not answer users | RESEARCH #2 |
| Require shopper consent before re-matching a deal to a different trip | Silent swaps to a slower traveller | RESEARCH #3 |
| Show the payout date on the traveller's deal view | Late traveller payouts | RESEARCH #4 |
| Put "who pays duty" into the accepted deal terms and the timeline | Customs disputes; P1 stores `accepts_duty` but does not show it as a term | RESEARCH #7 |
| Condition photo at handover; "keep original packaging" policy | Damaged or wrong items; boxes thrown away to dodge duty | RESEARCH #9 |
| Corridor launch playbook: recruit travellers before shoppers on 2–3 corridors | The supply shortage killed the earlier apps; this is go-to-market, not code | RESEARCH #10 |
| Traveller cancellation deposit (P2+) | A stronger deterrent than the trust-score penalty alone | RESEARCH #3, gap idea |
| Hindi copy review by a native speaker before launch | Machine-drafted Hindi reads badly and lowers trust | Phase 0 |
| Hindi translation of the legal pages | Legal text is English DRAFT pending lawyer review | Phase 1 |
| Request visibility selector (circles-only requests) | Trips have it; requests post as public in P1 | Phase 1 |
| Send photos straight to storage with a signed upload link instead of through the Worker | Cloudflare's security filter blocked one test photo (a false alarm, 403 before it reached the app); 0 of 24 in a follow-up measurement. The person sees "couldn't send". It would also cost less Worker time | Test site, 26 Dec 2026 |
| Rename a circle, or choose who takes over | Today the longest-standing member takes over when the person running it leaves | Circles build, 27 Dec 2026 |
| Explore: trips first, with filters behind a button; a shorter posting form | Suggested with the simpler Home, not approved | Friends-ready build, 27 Dec 2026 |
| Moderation: "Open deal" under flagged messages opens only for people in that deal, and flags show as codes (`advance_payment`) | An admin gets "not found". Stopped deals show everything on the Moderation page itself | Friends-ready build, 27 Dec 2026 |
| Let the other person add their side in writing when a problem is reported, with photos | Today they answer in the chat, which Laao reads | Friends-ready build, 27 Dec 2026 |
| Let an admin delete their account. Needs a migration | `audit_admin` can't be changed, so the database refuses to remove anyone who has made an admin decision; "Delete my account" fails for them | Friends-ready build, 27 Dec 2026 |
| Keep the end of the address when the language is switched in the first moment after opening a page | Until the page's JavaScript is ready the link has no `?next=` or `?for=`, so somebody signing in from an invite lands on Home instead of the invite | Test site check, 28 Dec 2026 |
