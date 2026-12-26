# Proposal: Pick up and bring

Status: **approved and built on 26 Dec 2026**, behind `PICKUPS_ENABLED`. Off on the live site until `LEGAL_TODO.md` #13 is answered.
Added to the design while building: `deals.kind`, so a deal keeps its type even if its request is deleted.

## The idea

The item is already bought and sitting at someone's home abroad. The shopper needs a person to collect it and bring it to India.

> Priya's AirPods are at her cousin's house in San Jose. Rohan collects and checks them, flies to Bengaluru, and hands them over.
> Priya pays him only the ₹2,200 reward.

Three people are involved: the **shopper** (Priya), the **traveller** (Rohan) and the **giver** (her cousin), who doesn't need an account.

## How it differs from today

| | Buy and bring (today) | Pick up and bring |
|---|---|---|
| Who buys | The traveller, with their own money | Already bought |
| Traveller's money at risk | Item price | None |
| Shopper's item at risk | No | **Yes: the traveller holds it from pickup to handover** |
| Shopper pays at handover | Item + reward | Reward only |
| Proof in the middle | Receipt | Photos, checklist and pickup code |
| Must match on | Country | **City**, because someone has to go there |
| Main danger | A no-show leaves the traveller out of pocket | **Something illegal hidden in a stranger's box** |

## Safety rules

The danger is drugs or other illegal goods. The traveller is the one stopped at the airport. These are product rules, not settings:

1. **Nothing sealed.** The traveller opens and sees everything. Gift wrap and taped boxes are refused.
2. **An exact list.** The shopper lists every item and its value. Anything not on the list stays behind.
3. **Photos before leaving.** At least two, taken at pickup, visible to both people.
4. **A clean way out.** The traveller can refuse at the door for any reason. It never hurts their trust score.
5. **Allowed categories only.** Electronics, phones, laptops, watches, clothing, shoes, books, toys, baby items.
   No medicine, supplements, food, cosmetics, liquids or "other".
6. **Same circle only**, until ID verification exists (Phase 2).
7. **A value cap** of ₹25,000 per item, until payments can be held (Phase 2).
8. **A plain warning** the traveller must accept each time: "You're responsible for everything in your bag. Open it and check it."

## The deal, step by step

| Step | What happens | Shown as |
|---|---|---|
| 1 | Offer, counter, accept, as today | Accepted |
| 2 | The shopper adds the giver's name, phone and address, and sends the giver the **pickup code** | Accepted |
| 3 | Rohan arrives, opens the item, ticks the checklist and takes photos | Accepted |
| 4 | The giver tells him the pickup code. He enters it | **Collected** |
| 5 | He flies and lands | In transit, Landed |
| 6 | Priya checks the item, shows her handover code and pays the reward | Delivered |
| 7 | Both rate each other | Completed |

The code comes **after** the checklist and photos, so nobody can skip them. The pickup code follows the same rules as the handover code:
used once, never stored, locked for 15 minutes after 5 wrong tries.

**When things go wrong**

| Problem | What happens |
|---|---|
| The item isn't as listed, or is sealed | "Refuse this item" with a reason. The deal is cancelled, no penalty, and the request reopens |
| Nobody is home | Same button, reason "Nobody was there" |
| Not collected by the deadline | Cancelled automatically, as unbought items are today |
| The flight is cancelled after pickup | "I need to give it back". The deal closes when the **shopper** confirms the item was returned |
| The item is lost or damaged | "Report a problem". An admin sees the list, photos and both codes |

## Screens

- **Post a request** starts with one question: "Has it been bought?" *No, I need someone to buy it* / *Yes, it needs picking up*.
  The second asks for the item list, values, pickup city and size. It drops the product price and savings card.
- **Request page and lists** say "Pick up in San Jose" and show the reward only.
- **Deal page** has a pickup panel: address and directions, checklist, photos, code entry, and "Refuse this item".
- **Trips** get a city picker instead of a free-text city, plus "I can also pick things up" (off by default).
- **Safety page** gets a section on carrying things for others.

## Matching

Everything today applies, plus:
- the pickup city is in the traveller's departure area (Bay Area, New York area, Dubai and so on)
- the traveller opted in to pickups, and both people share a circle
- the trip departs at least 3 days from now, so there is time to collect

The declared value counts against the traveller's customs allowance, exactly as bought items do. If duty is due, the existing
"I'll pay customs duty" choice applies.

## Database changes (migration proposal)

```sql
-- Which kind of request, and where it is collected
alter table public.requests
  add column kind text not null default 'buy' check (kind in ('buy', 'pickup')),
  add column pickup_city_id text references public.cities(id),
  add constraint pickup_needs_city check (kind = 'buy' or pickup_city_id is not null);

alter table public.trips
  add column from_city_id text references public.cities(id),   -- null on older trips: they never match pickups
  add column accepts_pickups boolean not null default false;

-- What is in the parcel. Frozen once a deal is accepted.
create table public.request_items (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  quantity int not null check (quantity between 1 and 10),
  value_paise bigint not null check (value_paise > 0)
);

-- One per pickup deal: the giver's details and what the traveller confirmed
create table public.deal_pickups (
  deal_id uuid primary key references public.deals(id) on delete cascade,
  giver_name text, giver_phone_e164 text, address text,        -- erased 7 days after the deal ends
  code_nonce text not null, attempts int not null default 0, locked_until timestamptz,
  checklist jsonb, photo_paths text[] not null default '{}',
  collected_at timestamptz, refused_reason text
);

insert into public.deal_transitions values
  ('ACCEPTED',  'collect',         'PURCHASED'),
  ('ACCEPTED',  'refuse_item',     'CANCELLED'),
  ('PURCHASED', 'confirm_return',  'CANCELLED');
-- Plus: pickup metros abroad in cities (about 25), a private "pickup-photos" bucket, and row-level security on both tables.
```

**Reusing the PURCHASED status, labelled "Collected".** It means the same thing in both flows: the traveller has the item. A new status
would touch about 20 files for no gain. The `collect` event keeps the history truthful.

**Who can read what.** The giver's details and the photos: only the two people in the deal, only after it is accepted. The code's nonce:
the server only. The item list: whoever can see the request. The giver never agreed to Laao's terms, so the shopper confirms they have
permission to share those details, and we delete them after 7 days.

## Tests before it counts as done

- State machine: every new event, wrong person, wrong order; SQL and TypeScript still agree
- Matching: same country but different city fails; no opt-in fails; different circles fails
- Pickup code can't be entered before the checklist and two photos exist (checked on the server)
- RLS: address, phone and photos hidden before acceptance and from outsiders; erased after 7 days
- Refusing never lowers trust; the customs meter counts the declared value
- End to end: a full pickup deal, a refusal at the door, and a return

## Order of work

1. Database, rules, matching and tests
2. City picker on trips, and the new request form
3. Pickup panel on the deal page: checklist, photos, code
4. Refuse and return flows, safety page, Hindi
5. End-to-end tests, then the test site only

It stays off on the live site, behind a setting, until the lawyer has answered LEGAL_TODO #13.

## Decisions for the owner

| # | Question | Suggested |
|---|---|---|
| 1 | Who can use it at first? | Same circle only |
| 2 | Highest item value? | ₹25,000 |
| 3 | Medicines? People will ask for them most | No, not in the first version |

## Not in this version

Couriers or shipping to the traveller, sealed gifts, insurance, giver accounts, and India-to-abroad pickups.
