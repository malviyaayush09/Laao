/** Which drawing stands for an item: what it's called decides first, then its category. */
export const THINGS = ["headphones", "earbuds", "reader", "phone", "laptop", "watch", "beauty", "kurta", "jeans", "shoes", "bricks", "book", "jar", "baby", "chocolate", "parcel"] as const;
export type ThingName = (typeof THINGS)[number];

const WORDS: [RegExp, ThingName][] = [
  [/\b(air ?pods|ear ?buds|galaxy buds|ear ?phones)\b/i, "earbuds"],
  [/\b(kindle|e-?reader|kobo|ipad|tablet)\b/i, "reader"],
  [/\b(headphones?|headset|bose|wh-?1000)/i, "headphones"],
  [/\b(jeans|denim|levi)/i, "jeans"],
  [/\b(kurtas?|shirts?|sweater|hoodie|jacket|saree|dress)\b/i, "kurta"],
  [/\b(lego|duplo|bricks?)\b/i, "bricks"],
  [/\b(garmin|fitbit|watch(es)?)\b/i, "watch"],
  [/\b(iphone|pixel \d|smartphone|galaxy s\d)/i, "phone"],
  [/\b(macbook|laptop|chromebook|thinkpad)\b/i, "laptop"],
  [/\b(shoes?|sneakers?|trainers|sandals|nike|adidas)\b/i, "shoes"],
  [/\b(chocolates?|cookies|biscuits?|candy)\b/i, "chocolate"],
  [/\b(books?|novel)\b/i, "book"],
  [/\b(vitamins?|protein|supplements?|omega)\b/i, "jar"],
  [/\b(perfume|serum|cream|lipstick|sunscreen)\b/i, "beauty"],
];
const CATEGORY: Record<string, ThingName> = {
  electronics: "headphones", phone: "phone", laptop: "laptop", watch: "watch", cosmetics: "beauty", clothing: "kurta", shoes: "shoes", toys: "bricks", books: "book", supplements: "jar", baby: "baby", food: "chocolate",
};

export function thingFor(title: string, category?: string | null): ThingName {
  return WORDS.find(([re]) => re.test(title))?.[1] ?? CATEGORY[category ?? ""] ?? "parcel";
}
