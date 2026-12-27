/**
 * Legal and safety copy. ALL TEXT IS DRAFT for lawyer review (DPDP Act 2023 / DPDP Rules 2025 aware).
 * English only in Phase 1; Hindi legal translation is in docs/BACKLOG.md. Facts about customs come from the
 * customs_rules / restricted_items tables, never from this file.
 */
export interface LegalSection { heading: string; body: string[] }

export const LEGAL_SLUGS = ["terms", "privacy", "prohibited-items", "customs", "safety", "payments", "community"] as const;
export type LegalSlug = (typeof LEGAL_SLUGS)[number];

export const LEGAL: Record<Exclude<LegalSlug, "prohibited-items" | "customs">, LegalSection[]> = {
  terms: [
    { heading: "What Laao is", body: ["Laao is a marketplace that introduces travellers flying into India to people who want items bought abroad. Laao is not a party to the purchase, does not buy or carry goods, and does not hold your money."] },
    { heading: "Your responsibilities", body: ["Travellers must only carry items they are allowed to carry, declare goods to customs where required, and pay any duty that applies to them.", "Shoppers must not request prohibited or restricted items, and must describe items honestly.", "Both sides must follow the Community rules."] },
    { heading: "Pay on handover (beta)", body: ["During the beta, the shopper pays the traveller directly at handover. The deal closes when the traveller enters the shopper's 6-digit handover code. Laao does not process these payments."] },
    { heading: "Accounts and termination", body: ["We may suspend accounts that break these terms, receive credible reports of fraud or harassment, or put others at risk."] },
    { heading: "Liability", body: ["[DRAFT — to be completed by counsel: limitation of liability, governing law, grievance officer contact as required under Indian IT rules.]"] },
  ],
  privacy: [
    { heading: "What we collect and why", body: ["Account: name, phone and/or email, home city, language — to run your account (consent: account).", "Posts and deals: trips, requests, offers, receipts, chat messages and ratings — to match and complete deals.", "Notifications: device push tokens and your channel choices — to tell you about matches and deals (consent: email, WhatsApp, push are separate and optional).", "We never store Aadhaar numbers or ID document images."] },
    { heading: "Who can see what", body: ["Your public profile (name, city, trust score, badges, ratings) is visible to signed-in users.", "Your phone number, WhatsApp and email are shown only to someone after both of you accept a deal.", "Photos you add to a request are visible to anyone who can see that request. We remove the place and time phones hide inside a photo before it is sent.", "If you report a problem on a deal, the other person sees what you wrote. If you report a person, a post, a message or a circle, only our team sees it.", "Receipts and chat are visible only to the two people in the deal, and to our team when investigating a report or dispute."] },
    { heading: "Your rights", body: ["Download your data from Settings → Privacy.", "Withdraw optional consents at any time from Settings → Privacy; we keep a log of consent changes.", "Delete your account from Settings → Privacy. We delete personal data and keep anonymised deal records needed for disputes and audits."] },
    { heading: "Retention and breaches", body: ["[DRAFT — retention periods, breach notification to the Data Protection Board and affected users, data processor list, grievance and consent manager details: to be completed by counsel under the DPDP Rules 2025.]"] },
  ],
  safety: [
    { heading: "Before you meet", body: ["Agree on a public, well-lit place — airport arrivals halls and busy cafés work well.", "Keep all conversation in Laao chat so we can help if something goes wrong."] },
    { heading: "At handover", body: ["Shoppers: check the item first. Share your 6-digit handover code only when the item is in your hands.", "Travellers: enter the code in the app before you leave. Pay-on-handover means the shopper pays you then."] },
    { heading: "Carrying something that’s already bought", body: [
      "You answer for everything in your bag, whoever it belongs to. Open the item and look inside before you take it. Never carry anything sealed, taped or gift-wrapped.",
      "Compare it with the list in the deal. If there is anything extra, or anything you don’t recognise, leave it there.",
      "You can refuse at the door for any reason, and it never affects your trust score. If you feel pressured, refuse and report it.",
      "Shoppers: list everything, and tell the person handing it over that the traveller will open it and take photos.",
    ] },
    { heading: "Red flags", body: ["Anyone asking for an advance payment, a payment to a friend's account, or a 'token amount' outside Laao.", "Payment links that look almost like a real brand.", "Pressure to move to another app before the deal is accepted.", "Report and block from inside the chat."] },
  ],
  payments: [
    { heading: "Beta: pay on handover", body: ["Laao does not take or hold your money during the beta. The shopper pays the traveller the item price and reward at handover.", "The platform fee is ₹0 during the beta and is always shown before you post."] },
    { heading: "Coming next", body: ["Protected payments through a licensed payment provider, with money held until handover and released by the code. Laao will still never hold funds in its own account."] },
  ],
  community: [
    { heading: "Be honest", body: ["Describe items, prices and dates truthfully. Upload real receipts."] },
    { heading: "Be respectful", body: ["No harassment, hate or threats. No spam or fake profiles."] },
    { heading: "Stay legal", body: ["No prohibited items, no commercial smuggling, no splitting goods to dodge duty."] },
  ],
};
