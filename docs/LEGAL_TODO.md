# Legal and regulatory items to verify

Everything here is seeded or shown with `needs_verification = true` until a person checks it against the primary
source. Nothing in this file is legal advice.

| # | Item | What we have | Source to check | Status |
|---|---|---|---|---|
| 1 | Baggage Rules 2026, general free allowance ₹75,000 (air/sea, residents and tourists of Indian origin) | Notification No. 14/2026-Customs (N.T.), dated 1 Feb 2026, in force 2 Feb 2026. Several secondary sources confirm ₹75,000. | CBIC gazette notification; [PIB release](https://pib.gov.in/PressReleasePage.aspx?PRID=2222384); [indiabudget.gov.in cus1426](https://www.indiabudget.gov.in/doc/cen/cus1426.pdf) | needs_verification |
| 2 | ₹25,000 allowance for foreign tourists | From the spec only. **Not confirmed** by a source found in Phase 0. | Rule table in notification 14/2026 | needs_verification |
| 3 | One extra laptop for passengers aged 18+, and no pooling of allowances across family members | From the spec | Notification 14/2026; [Bengaluru Customs FAQ](https://bangalorecustoms.gov.in/wp-content/uploads/2026/02/cco_faq_2026.pdf) | needs_verification |
| 4 | Land-border arrivals get no general free allowance | Official FAQ, per a search snippet | Bengaluru Customs FAQ (as above) | needs_verification. Only air and sea corridors at launch. |
| 5 | Duty rates by category (`duty_rates`) | Placeholders only | Customs Tariff / baggage rate (BCD + SWS + IGST), Master Circular 04/2026 | needs_verification |
| 6 | Prohibited and restricted items list | To be seeded from CBIC lists, with a URL per row | CBIC baggage guide; DGFT import policy | needs_verification |
| 7 | Carrying goods for someone else as "bona fide baggage". Does buying for a third party for a reward fall outside baggage rules (commercial quantity, or import for trade)? | **Core business-model risk** | Customs lawyer | open |
| 8 | DPDP Act 2023 + DPDP Rules 2025: consent notices, retention, deletion, breach reporting to the Board, rules for children | Designed for (consents, data_requests, incident_log) | Lawyer review of the Terms and Privacy drafts | open |
| 9 | Keeping chat messages after account deletion, or while a dispute is open | Proposal: delete bodies for closed deals and hold them while a dispute is open | Lawyer | open |
| 10 | Whether the marketplace model needs escrow or a payment-aggregator arrangement (Razorpay Route vs RazorpayX Escrow+) | Spec asks to confirm with Razorpay | Razorpay and a lawyer | open (Phase 2) |
| 11 | GST on the platform fee, and TCS for e-commerce operators (GST s.52), TDS under s.194-O | Not designed yet | CA | open (before any fee is charged) |
| 12 | DLT registration for SMS OTP sender ID and templates (TRAI) | Needed for production phone OTP | SMS vendor | open |
| 13 | Carrying an item someone else already owns, for a reward ("pick up and bring"). Is it treated differently from buying for a third party (#7)? What is the traveller's liability if something illegal is found, and does an opened, listed and photographed item change it? Do export rules in the pickup country apply? | Proposal only: `docs/proposals/pickup-and-bring.md` | Customs lawyer, before the feature is live | open |
| 14 | Storing the giver's name, phone and address when they have no account and gave no consent to Laao | Proposal: the shopper confirms permission; erased 7 days after the deal | Lawyer (DPDP) | open |
