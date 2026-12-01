import type { Level, Package, SceneKind } from './types';
import { tripExtras } from '@/data/tripExtras';

// Data and rules for the home page trip planner. The page maps every published
// package to a FinderTrip on the server, so only what the planner needs
// crosses to the client.

export const departureCities = ['dhaka', 'chattogram', 'sylhet'] as const;
export type DepartureCity = (typeof departureCities)[number];

/** [longitude, latitude] */
export type LonLat = [number, number];

export const cityInfo: Record<DepartureCity, { label: string; coords: LonLat }> = {
  dhaka: { label: 'Dhaka', coords: [90.4125, 23.8103] },
  chattogram: { label: 'Chattogram', coords: [91.7832, 22.3569] },
  sylhet: { label: 'Sylhet', coords: [91.8687, 24.8949] },
};

export const vibes = ['beach', 'hills', 'snow', 'water', 'nature', 'heritage', 'adventure', 'romantic', 'family'] as const;
export type Vibe = (typeof vibes)[number];

export const sortModes = ['best', 'cheapest', 'closest', 'soonest'] as const;
export type SortMode = (typeof sortModes)[number];

export const groupTypes = ['solo', 'couple', 'friends', 'family'] as const;
export type GroupType = (typeof groupTypes)[number];
export const groupSize: Record<GroupType, number> = { solo: 1, couple: 2, friends: 4, family: 4 };

export type Where = 'bangladesh' | 'abroad' | 'both';

const vibesByScene: Record<SceneKind, Vibe[]> = {
  hills: ['hills', 'nature'],
  snow: ['snow', 'hills'],
  beach: ['beach'],
  island: ['beach'],
  waterfall: ['water', 'nature'],
  lake: ['water', 'nature'],
  haor: ['water', 'nature'],
  forest: ['nature'],
  tea: ['nature'],
  mangrove: ['nature'],
  heritage: ['heritage'],
  city: ['heritage'],
};

// Where each trip ends up, for the map. Known packages first, then a region
// fallback so a new package added in Supabase still gets a pin.
const coordsBySlug: Record<string, LonLat> = {
  'manali-solang-valley': [77.1887, 32.2432],
  'shimla-kufri': [77.1734, 31.1048],
  'spiti-tirthan-valley': [78.0711, 32.2276],
  'kinnaur-kalpa-sangla': [78.2453, 31.5363],
  'dharamshala-dalhousie': [76.3234, 32.219],
  'srinagar-kashmir-heaven': [74.7973, 34.0837],
  'sajek-valley-tour': [92.2939, 23.3824],
  'saint-martin-island-tour': [92.3232, 20.6237],
  'nafakhum-waterfall-trek': [92.4249, 21.7337],
  'keokradong-summit-trek': [92.5167, 21.9497],
  'sundarbans-mangrove-safari': [89.5403, 21.9497],
  'sreemangal-tea-garden-tour': [91.7315, 24.3065],
  'tanguar-haor-houseboat': [91.0766, 25.1316],
  'ratargul-bichanakandi-tour': [91.9198, 25.0094],
  'kaptai-lake-rangamati-tour': [92.1966, 22.6533],
  'kuakata-sea-beach-tour': [90.1218, 21.8167],
};

const coordsByRegion: Record<string, LonLat> = {
  bandarban: [92.2185, 22.1953],
  rangamati: [92.1753, 22.6533],
  "cox's bazar": [91.9847, 21.4272],
  khulna: [89.5403, 22.8456],
  sylhet: [91.8687, 24.8949],
  moulvibazar: [91.7774, 24.4829],
  sunamganj: [91.3992, 25.0658],
  patuakhali: [90.3298, 22.3596],
  khagrachari: [91.9847, 23.1193],
  chattogram: [91.7832, 22.3569],
  dhaka: [90.4125, 23.8103],
  himachal: [77.1734, 31.1048],
  kashmir: [74.7973, 34.0837],
};

// Bangladesh, roughly: anything inside this box counts as a home trip.
function inBangladesh([lon, lat]: LonLat) {
  return lon >= 88 && lon <= 92.8 && lat >= 20.5 && lat <= 26.7;
}

const cityByPickupPrefix: Record<string, DepartureCity> = { dhaka: 'dhaka', ctg: 'chattogram', syl: 'sylhet' };

export type FinderPickup = { name: string; detail: string; time: string; fee: number; city: DepartureCity | null };
export type FinderDay = { day: number; title: string; summary?: string; items: string[]; meals?: string; stay?: string };

export type FinderTrip = {
  slug: string;
  title: string;
  tagline?: string;
  region: string;
  level: Level;
  scene: SceneKind;
  vibes: Vibe[];
  image?: string;
  coords: LonLat | null;
  abroad: boolean;
  durationDays: number;
  durationNights: number;
  price: number;
  originalPrice: number;
  /** Extra fare per person for each city the trip picks up from. */
  departureFees: Partial<Record<DepartureCity, number>>;
  departures: { startDate: string; seatsLeft: number }[];
  pickups: FinderPickup[];
  itinerary: FinderDay[];
  inclusions: string[];
  bestMonths: number[];
  feel?: string;
  mustEat: string[];
  tips: string[];
  avoid: string[];
  sortOrder: number;
};

export type FinderFilters = {
  from: DepartureCity;
  budgetMode: 'person' | 'group';
  budget: number | null; // null = any
  maxDays: number | null; // null = any
  travellers: number;
  month: number; // 1–12
  group: GroupType | null;
  vibes: Vibe[];
  where: Where;
  maxHours: number | null;
  hideOffSeason: boolean;
  stretchBudget: boolean; // allow up to 20% over
  kidFriendly: boolean;
  easyGoing: boolean;
  datedOnly: boolean;
};

export type FinderMatch = FinderTrip & {
  perPerson: number;
  total: number;
  match: number;
  distanceKm: number;
  hours: number | null;
  inSeason: boolean;
  overBy: number; // per person, 0 when within budget
  nextDeparture?: { startDate: string; seatsLeft: number };
};

function cityOf(pickupId: string) {
  return cityByPickupPrefix[pickupId.split('-')[0] ?? ''] ?? null;
}

function departureFeesFor(p: Package): FinderTrip['departureFees'] {
  const fees: FinderTrip['departureFees'] = {};
  for (const pickup of p.pickupPoints) {
    const city = cityOf(pickup.id);
    if (!city) continue;
    const fee = Math.max(0, pickup.extraFee);
    fees[city] = Math.min(fees[city] ?? fee, fee);
  }
  // Older records without city-coded pickups still leave from Dhaka.
  if (Object.keys(fees).length === 0) fees.dhaka = 0;
  return fees;
}

export function toFinderTrip(p: Package, today: string): FinderTrip {
  const coords = coordsBySlug[p.slug] ?? coordsByRegion[p.region.toLowerCase()] ?? null;
  const extras = tripExtras[p.slug];
  const tripVibes = new Set<Vibe>(vibesByScene[p.scene] ?? ['nature']);
  if (p.level === 'Challenging' || p.level === 'Moderate') tripVibes.add('adventure');
  if (p.categorySlug.includes('honeymoon') || p.scene === 'island' || p.scene === 'beach') tripVibes.add('romantic');
  if (p.categorySlug.includes('family') || p.level === 'Beginner') tripVibes.add('family');
  return {
    slug: p.slug,
    title: p.title,
    tagline: p.tagline ?? p.shortDescription,
    region: p.region,
    level: p.level,
    scene: p.scene,
    vibes: [...tripVibes],
    image: p.images[0],
    coords,
    abroad: coords ? !inBangladesh(coords) : false,
    durationDays: p.durationDays,
    durationNights: p.durationNights,
    price: p.price,
    originalPrice: p.originalPrice,
    departureFees: departureFeesFor(p),
    departures: p.batches.filter((b) => b.startDate >= today && b.seatsLeft > 0).map((b) => ({ startDate: b.startDate, seatsLeft: b.seatsLeft })),
    pickups: p.pickupPoints.map((pp) => ({ name: pp.name, detail: pp.detail, time: pp.time, fee: pp.extraFee, city: cityOf(pp.id) })),
    itinerary: p.itinerary.map((d) => ({ day: d.day, title: d.title, summary: d.summary, items: d.items.map((i) => (i.time ? `${i.time} · ${i.text}` : i.text)), meals: d.meals, stay: d.stay })),
    inclusions: p.inclusions,
    bestMonths: extras?.bestMonths ?? [10, 11, 12, 1, 2, 3],
    feel: extras?.feel,
    mustEat: extras?.mustEat ?? [],
    tips: extras?.tips ?? [],
    avoid: extras?.avoid ?? [],
    sortOrder: p.sortOrder,
  };
}

export function distanceKm(a: LonLat, b: LonLat) {
  const toRad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * toRad;
  const dLon = (b[0] - a[0]) * toRad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * toRad) * Math.cos(b[1] * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Rough one-way road time inside Bangladesh; trips abroad need a flight so return null. */
export function roadHours(km: number, abroad: boolean) {
  if (abroad) return null;
  return Math.max(2, Math.round((km * 1.4) / 38 + 1));
}

/** Trips that leave from the chosen city and fit every filter, priced for that city. */
export function matchTrips(trips: FinderTrip[], f: FinderFilters): FinderMatch[] {
  const origin = cityInfo[f.from].coords;
  const out: FinderMatch[] = [];
  for (const trip of trips) {
    const fee = trip.departureFees[f.from];
    if (fee === undefined) continue;
    const perPerson = trip.price + fee;
    const total = perPerson * f.travellers;
    const perPersonBudget = f.budget === null ? null : f.budgetMode === 'group' ? f.budget / Math.max(1, f.travellers) : f.budget;
    const ceiling = perPersonBudget === null ? Infinity : perPersonBudget * (f.stretchBudget ? 1.2 : 1);
    if (perPerson > ceiling) continue;
    if (f.maxDays !== null && trip.durationDays > f.maxDays) continue;
    if (f.vibes.length > 0 && !f.vibes.some((v) => trip.vibes.includes(v))) continue;
    if (f.where === 'bangladesh' && trip.abroad) continue;
    if (f.where === 'abroad' && !trip.abroad) continue;
    const inSeason = trip.bestMonths.includes(f.month);
    if (f.hideOffSeason && !inSeason) continue;
    if ((f.kidFriendly || f.easyGoing) && trip.level !== 'Beginner') continue;
    if (f.easyGoing && trip.scene === 'waterfall') continue;
    const departures = trip.departures;
    if (f.datedOnly && departures.length === 0) continue;
    const km = trip.coords ? distanceKm(origin, trip.coords) : 0;
    const hours = roadHours(km, trip.abroad);
    if (f.maxHours !== null && (hours === null || hours > f.maxHours)) continue;

    const overBy = perPersonBudget === null ? 0 : Math.max(0, Math.round(perPerson - perPersonBudget));
    out.push({
      ...trip,
      perPerson,
      total,
      distanceKm: km,
      hours,
      inSeason,
      overBy,
      nextDeparture: departures[0],
      match: matchScore(trip, f, { perPerson, perPersonBudget, inSeason, overBy }),
    });
  }
  return out;
}

function matchScore(trip: FinderTrip, f: FinderFilters, x: { perPerson: number; perPersonBudget: number | null; inSeason: boolean; overBy: number }) {
  let score = 92;
  if (!x.inSeason) score -= 14;
  if (x.overBy > 0) score -= Math.min(15, Math.round((x.overBy / (x.perPersonBudget ?? 1)) * 60));
  if (f.maxDays !== null) score -= Math.min(10, (f.maxDays - trip.durationDays) * 3);
  if (f.vibes.length > 0) score += Math.min(6, f.vibes.filter((v) => trip.vibes.includes(v)).length * 3);
  if ((f.group === 'family' || f.group === 'solo') && trip.level === 'Challenging') score -= 8;
  if (f.group === 'couple' && trip.vibes.includes('romantic')) score += 3;
  if (trip.originalPrice > trip.price) score += 2;
  return Math.max(55, Math.min(99, score));
}

export function sortMatches(matches: FinderMatch[], mode: SortMode): FinderMatch[] {
  const list = [...matches];
  switch (mode) {
    case 'cheapest':
      return list.sort((a, b) => a.perPerson - b.perPerson);
    case 'closest':
      return list.sort((a, b) => a.distanceKm - b.distanceKm);
    case 'soonest':
      return list.sort((a, b) => (a.nextDeparture?.startDate ?? '9999').localeCompare(b.nextDeparture?.startDate ?? '9999'));
    case 'best':
      return list.sort((a, b) => b.match - a.match || a.sortOrder - b.sortOrder);
  }
}

/** When nothing fits: how many trips a bigger budget would bring back, and the cheapest of them per person. */
export function budgetHint(trips: FinderTrip[], f: FinderFilters): { count: number; cheapest: number } | null {
  const m = matchTrips(trips, { ...f, budget: null });
  if (m.length === 0) return null;
  return { count: m.length, cheapest: Math.min(...m.map((x) => x.perPerson)) };
}

/** A rough split of the per-person price, for the "where your money goes" bar. Estimates only. */
export function costSplit(trip: FinderMatch) {
  const shares: [string, number, string][] = trip.abroad
    ? [
        ['Travel', 0.38, '#38bdf8'],
        ['Stay', 0.3, '#f59e0b'],
        ['Food', 0.16, '#34d399'],
        ['Local transport', 0.08, '#a78bfa'],
        ['Activities', 0.05, '#f472b6'],
        ['Buffer', 0.03, '#facc15'],
      ]
    : [
        ['Travel', 0.3, '#38bdf8'],
        ['Stay', 0.3, '#f59e0b'],
        ['Food', 0.2, '#34d399'],
        ['Local transport', 0.1, '#a78bfa'],
        ['Activities & guide', 0.07, '#f472b6'],
        ['Buffer', 0.03, '#facc15'],
      ];
  return shares.map(([label, share, color]) => ({ label, color, amount: Math.round(trip.perPerson * share) }));
}

export const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
