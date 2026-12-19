# Research: why peer-to-peer crowdshipping apps disappoint users (Phase 0)

Method: one subagent, about 15 minutes of web search, Dec 2026. Sources are Trustpilot, the App Store, Product Hunt and news articles.
No Google Play or Reddit threads turned up. Trustpilot reviews are not fact-checked, so treat each complaint as what reviewers
said happened. **[U]** marks a point we could not confirm.

## Status of each app

| App | Status | Source |
|---|---|---|
| Grabr | Still running. Trustpilot 4.5/5 from about 1.9k reviews, 9% of them 1-star | [trustpilot](https://www.trustpilot.com/review/grabr.io) |
| PiggyBee (BE) | Shut down, about 2022 [U]. Income never covered costs, and the payment was too small for travellers to bother | [sharetraveler](https://sharetraveler.com/piggybee-shutters-crowdsourced-delivery-business/) |
| Airfrov (SG) | Shut down 1 Apr 2021 (COVID) | [mothership](https://mothership.sg/2021/03/airfrov-close/) |
| Backpack (backpackbang) | Looks dead; Trustpilot 1.6/5 | [trustpilot](https://uk.trustpilot.com/review/backpackbang.com) |
| Drazex | New US app with very few ratings; no sign it serves India | [App Store](https://apps.apple.com/us/app/drazex/id6745257349) |
| AirWayBill | Probably dead (App Store link returns 404) [U] | [imagesretailme](https://www.imagesretailme.com/airwaybill-making-online-shopping-easier/) |
| CarryMates / KVEST | Small domestic beta in 2018, and a company that probably never launched [U] | [inc42](https://inc42.com/startups/will-p2p-platform-carrymates-be-the-airbnb-of-the-courier-and-logistics-industry/), [gust](https://gust.com/companies/kvest-2) |

## Top 10 complaints and what in the spec answers each

| # | Complaint (apps) | Spec item that addresses it | Gap left |
|---|---|---|---|
| 1 | Refunds are slow or missing, or go only to an in-app wallet (Backpack, Grabr) | P2 Razorpay Route hold → refund or reverse to the original payment method; refund matrix; P1 pays on handover, so no money is held | Refund timelines promised in the UI → BACKLOG |
| 2 | Support never answers (Grabr, Backpack) | Report and block in chat; admin moderation queue; P2 disputes console | No support-response promise or ticket SLA → BACKLOG |
| 3 | Traveller cancels after the shopper pays, or the app swaps in a slower traveller without asking (Grabr) | Deal is bound to one trip (no silent swap); cancelling after accepting lowers trust (−5); purchase deadline auto-cancels | Shopper consent for re-matching → BACKLOG |
| 4 | Travellers are paid late (Grabr, Backpack) | P2 hold released at DELIVERED by the handover code; traveller onboarding at first paid deal | Payout date shown on the deal → BACKLOG |
| 5 | Late or missing delivery (Backpack, Grabr) | Deal timeline; purchase deadline; receipt step; P2 flight data drives IN_TRANSIT and LANDED; handover code proves delivery | — |
| 6 | Unfair or inflated rewards (Grabr) | Reward suggestion with high/low flag; landed-cost card says plainly when it is not cheaper; counters capped at 3 | — |
| 7 | Customs holds, confiscated goods, duty pushed onto the traveller (Grabr) | Customs allowance meter; restricted-item block and warn; `accepts_duty` flag; estimated duty on the landed-cost card; customs guide | Who pays the duty is set by a flag but not shown in the deal agreement → BACKLOG |
| 8 | Payment or verification stalls until the match falls through (Grabr) | P1 has no payment step; P2 payout onboarding only at the first paid deal, never at signup | — |
| 9 | Item wrong or damaged, e.g. box thrown away to dodge duty (Backpack, Grabr) | Receipt photo; P2 AI receipt check; disputes with evidence | Condition photo at handover, and a packaging policy → BACKLOG |
| 10 | Too few travellers, slow matching, spam offers (Grabr, PiggyBee, Airfrov) | Earnings preview (main traveller hook); return leg; circles to start; saved-search alerts; match notifications capped at one a day; traveller:shopper ratio as the north-star metric | Recruit travellers on a few busy corridors before inviting shoppers (GTM, not code) → BACKLOG |

Takeaway: the spec already targets the three failure modes. The biggest remaining gaps are **promises the product makes
visible** (refund timeline, payout date, support response time) and **shopper consent before any change to a deal**.
