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
| Google sign-in (OAuth callback route + button) | Optional in the P1 spec; email code works without a Google Cloud project | Phase 1 |
| Hindi translation of the legal pages | Legal text is English DRAFT pending lawyer review | Phase 1 |
| Request visibility selector (circles-only requests) | Trips have it; requests post as public in P1 | Phase 1 |
| Send photos straight to storage with a signed upload link instead of through the Worker | Cloudflare's security filter blocked one test photo (a false alarm, 403 before it reached the app); 0 of 24 in a follow-up measurement. The person sees "couldn't send". It would also cost less Worker time | Test site, 26 Dec 2026 |
| Let ordinary users start a circle (only admins can today) | Pick up and bring works only inside a circle, so a family or group of friends can't start using it on their own | Pickup build, 26 Dec 2026 |
