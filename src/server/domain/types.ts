import type { IsoDate } from "@/lib/dates";

export type Visibility = "public" | "circles";
export type RestrictedLevel = "none" | "restricted" | "prohibited";
export type PassengerClass = "resident_or_indian_origin" | "foreign_tourist";
export type HandoverOption = "airport" | "meetup" | "courier";

/** Public stats about a user that matching and scoring may use. */
export interface PartyStats {
  userId: string;
  trustScore: number; // 0–100
  dealsCompleted: number;
  responseRate: number | null; // 0–1, null when unknown
  idVerified: boolean;
}

export interface TripForMatch {
  id: string;
  travellerId: string;
  fromCountry: string; // ISO-2
  /** Departure area; null when the traveller typed a city we don't list. */
  fromMetroId: string | null;
  acceptsPickups: boolean;
  departureDate: IsoDate | null;
  toMetroId: string;
  arrivalDate: IsoDate;
  spareWeightKg: number;
  committedWeightKg: number; // weight already promised in accepted deals
  maxItemValuePaise: number;
  categories: string[]; // empty = any
  allowancePaise: number; // free allowance for the trip's passenger class
  committedValuePaise: number; // item value already accepted on this trip
  laptopSlotFree: boolean;
  handoverOptions: HandoverOption[];
  visibility: Visibility;
  status: "open" | "full" | "closed" | "cancelled";
}

export interface RequestForMatch {
  id: string;
  requesterId: string;
  fromCountry: string | null; // null = Any
  kind: "buy" | "pickup";
  /** Where an already-bought item is collected (pickup only). */
  pickupMetroId: string | null;
  deliverMetroId: string;
  neededBy: IsoDate | null;
  estWeightKg: number; // per unit
  quantity: number;
  itemValuePaise: number; // total INR value for all units
  rewardPaise: number;
  acceptsDuty: boolean;
  restrictedLevel: RestrictedLevel;
  categorySlug: string;
  visibility: Visibility;
  status: "open" | "matched" | "fulfilled" | "closed" | "cancelled";
}
