/**
 * Chat safety rules (Phase 1: regex/keyword, English + Hindi + Hinglish).
 * Outcome is a warning shown to the recipient plus flags stored on the message; messages are never dropped.
 * Phone numbers sent before a deal is accepted are masked.
 */

export type SafetyFlag = "advance_payment" | "third_party_account" | "upi_handle" | "phone_number" | "lookalike_link" | "off_platform";

export interface SafetyResult {
  flags: SafetyFlag[];
  /** Body to store/show; phone numbers are masked when contacts are still locked. */
  body: string;
}

const ADVANCE = [
  /\b(pay|send|transfer)\b.{0,20}\b(advance|upfront|first|before)\b/i,
  /\badvance\b.{0,15}\b(payment|pay|amount|money)\b/i,
  /\b(token|booking)\s+amount\b/i,
  /pehle\s+(paise|payment|pay)/i,
  /advance\s+(de|do|bhejo|bhej)/i,
  /पहले\s*(पैसे|पेमेंट)/,
  /एडवांस/,
];
const THIRD_PARTY = [
  /\b(my|mera|meri)\s+(friend|brother|cousin|dost|bhai|wife|sister)('?s)?\s+(account|a\/c|upi|number|gpay|paytm)/i,
  /\bsend\b.{0,25}\bto\b.{0,15}\b(friend|someone else|another)\b.{0,15}\baccount\b/i,
  /दोस्त\s*(के|का)\s*(अकाउंट|खाते)/,
];
const UPI = [/\b[\w.-]{2,}@(ybl|okaxis|okhdfcbank|oksbi|okicici|paytm|upi|apl|ibl|axl|ptyes|ptsbi|ptaxis|pthdfc)\b/i, /\b(gpay|google\s*pay|phonepe|paytm|upi)\b/i];
const OFF_PLATFORM = [/\b(whatsapp|telegram|signal)\s+(me|karo|pe|par|on)\b/i, /\bcontact me (on|at|via)\b/i];

/** Indian mobiles (+91 / 0 / bare 10 digits starting 6–9) and generic international numbers. */
const PHONE = /(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{2,5}\)?[\s-]?){2,4}\d{2,5}/g;
const INDIAN_MOBILE_DIGITS = /^(?:91|0)?[6-9]\d{9}$/;

const PAYMENT_BRANDS = ["razorpay", "paytm", "phonepe", "paypal", "stripe", "gpay", "googlepay", "bhimupi", "amazonpay"];
const URL_RE = /\bhttps?:\/\/([^\s/?#]+)[^\s]*/gi;

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) (dp[0] as number[])[j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const row = dp[i] as number[];
      const prev = dp[i - 1] as number[];
      row[j] = Math.min((prev[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return (dp[a.length] as number[])[b.length] ?? 0;
}

/** Domain label that imitates a payment brand without being it (e.g. "razorpaay", "paytm-secure"). */
export function isLookalikeDomain(host: string): boolean {
  const h = host.toLowerCase().replace(/^www\./, "");
  const labels = h.split(".");
  const registrable = labels.slice(-2).join(".");
  const name = labels.length >= 2 ? (labels[labels.length - 2] ?? "") : h;
  for (const brand of PAYMENT_BRANDS) {
    const official = [`${brand}.com`, `${brand}.in`, `${brand}.me`];
    if (official.includes(registrable)) return false;
    const squashed = h.replace(/[^a-z0-9]/g, "");
    if (squashed.includes(brand)) return true;
    const d = levenshtein(name.replace(/-/g, ""), brand);
    if (d > 0 && d <= 2 && brand.length >= 5) return true;
  }
  return false;
}

function digitsOnly(s: string): string {
  return s.replace(/\D/g, "");
}

export function scanMessage(body: string, opts: { contactsUnlocked: boolean }): SafetyResult {
  const flags = new Set<SafetyFlag>();
  if (ADVANCE.some((r) => r.test(body))) flags.add("advance_payment");
  if (THIRD_PARTY.some((r) => r.test(body))) flags.add("third_party_account");
  if (UPI.some((r) => r.test(body))) flags.add("upi_handle");
  if (OFF_PLATFORM.some((r) => r.test(body))) flags.add("off_platform");

  for (const m of body.matchAll(URL_RE)) {
    if (m[1] && isLookalikeDomain(m[1])) flags.add("lookalike_link");
  }

  let out = body;
  out = out.replace(PHONE, (match) => {
    const d = digitsOnly(match);
    const looksLikePhone = INDIAN_MOBILE_DIGITS.test(d) || (match.trim().startsWith("+") && d.length >= 9 && d.length <= 15);
    if (!looksLikePhone) return match;
    flags.add("phone_number");
    return opts.contactsUnlocked ? match : "•••• ••••••";
  });
  // Phone numbers are only a problem before acceptance.
  if (opts.contactsUnlocked) flags.delete("phone_number");

  return { flags: [...flags], body: out };
}
