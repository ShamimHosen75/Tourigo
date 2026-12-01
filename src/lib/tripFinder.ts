import type { Level, Package, SceneKind } from './types';

// Data and filtering rules for the home page trip planner. The page maps every
// published package to a FinderTrip on the server, so only what the planner
// needs crosses to the client.

export const departureCities = ['dhaka', 'chattogram', 'sylhet'] as const;
export type DepartureCity = (typeof departureCities)[number];

/** [longitude, latitude] */
export type LonLat = [number, number];

export const cityInfo: Record<DepartureCity, { label: string; coords: LonLat }> = {
  dhaka: { label: 'Dhaka', coords: [90.4125, 23.8103] },
  chattogram: { label: 'Chattogram', coords: [91.7832, 22.3569] },
  sylhet: { label: 'Sylhet', coords: [91.8687, 24.8949] },
};

export const vibes = ['mountains', 'sea', 'water', 'green', 'heritage'] as const;
export type Vibe = (typeof vibes)[number];

export const sortModes = ['best', 'cheapest', 'shortest', 'soonest'] as const;
export type SortMode = (typeof sortModes)[number];

export const groupTypes = ['solo', 'couple', 'friends', 'family'] as const;
export type GroupType = (typeof groupTypes)[number];
export const groupSize: Record<GroupType, number> = { solo: 1, couple: 2, friends: 4, family: 4 };

const vibeByScene: Record<SceneKind, Vibe> = {
  hills: 'mountains',
  snow: 'mountains',
  beach: 'sea',
  island: 'sea',
  waterfall: 'water',
  lake: 'water',
  haor: 'water',
  forest: 'green',
  tea: 'green',
  mangrove: 'green',
  heritage: 'heritage',
  city: 'heritage',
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

const cityByPickupPrefix: Record<string, DepartureCity> = {
  dhaka: 'dhaka',
  ctg: 'chattogram',
  syl: 'sylhet',
};

export type FinderPickup = { name: string; detail: string; time: string; fee: number; city: DepartureCity | null };
export type FinderDay = { day: number; title: string; summary?: string; items: string[]; meals?: string; stay?: string };

export type FinderTrip = {
  slug: string;
  title: string;
  tagline?: string;
  region: string;
  level: Level;
  scene: SceneKind;
  vibe: Vibe;
  image?: string;
  coords: LonLat | null;
  durationDays: number;
  durationNights: number;
  price: number;
  originalPrice: number;
  /** Extra fare per person for each city the trip picks up from. */
  departureFees: Partial<Record<DepartureCity, number>>;
  nextDeparture?: { startDate: string; seatsLeft: number };
  pickups: FinderPickup[];
  itinerary: FinderDay[];
  inclusions: string[];
  sortOrder: number;
};

export type FinderFilters = {
  from: DepartureCity;
  budget: number | null; // per person, null = any
  maxDays: number | null; // null = any
  travellers: number;
  vibes: Vibe[];
  levels: Level[];
  datedOnly: boolean;
  dealsOnly: boolean;
};

export type FinderMatch = FinderTrip & { perPerson: number; total: number };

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
  const upcoming = p.batches.find((b) => b.startDate >= today && b.seatsLeft > 0);
  return {
    slug: p.slug,
    title: p.title,
    tagline: p.tagline ?? p.shortDescription,
    region: p.region,
    level: p.level,
    scene: p.scene,
    vibe: vibeByScene[p.scene] ?? 'mountains',
    image: p.images[0],
    coords: coordsBySlug[p.slug] ?? coordsByRegion[p.region.toLowerCase()] ?? null,
    durationDays: p.durationDays,
    durationNights: p.durationNights,
    price: p.price,
    originalPrice: p.originalPrice,
    departureFees: departureFeesFor(p),
    nextDeparture: upcoming ? { startDate: upcoming.startDate, seatsLeft: upcoming.seatsLeft } : undefined,
    pickups: p.pickupPoints.map((pp) => ({ name: pp.name, detail: pp.detail, time: pp.time, fee: pp.extraFee, city: cityOf(pp.id) })),
    itinerary: p.itinerary.map((d) => ({ day: d.day, title: d.title, summary: d.summary, items: d.items.map((i) => (i.time ? `${i.time} · ${i.text}` : i.text)), meals: d.meals, stay: d.stay })),
    inclusions: p.inclusions,
    sortOrder: p.sortOrder,
  };
}

/** Trips that leave from the chosen city and fit every filter, priced for that city. */
export function matchTrips(trips: FinderTrip[], f: FinderFilters): FinderMatch[] {
  const out: FinderMatch[] = [];
  for (const trip of trips) {
    const fee = trip.departureFees[f.from];
    if (fee === undefined) continue;
    const perPerson = trip.price + fee;
    if (f.budget !== null && perPerson > f.budget) continue;
    if (f.maxDays !== null && trip.durationDays > f.maxDays) continue;
    if (f.vibes.length > 0 && !f.vibes.includes(trip.vibe)) continue;
    if (f.levels.length > 0 && !f.levels.includes(trip.level)) continue;
    if (f.datedOnly && !trip.nextDeparture) continue;
    if (f.dealsOnly && trip.originalPrice <= trip.price) continue;
    out.push({ ...trip, perPerson, total: perPerson * f.travellers });
  }
  return out;
}

export function sortMatches(matches: FinderMatch[], mode: SortMode, f: FinderFilters): FinderMatch[] {
  const list = [...matches];
  switch (mode) {
    case 'cheapest':
      return list.sort((a, b) => a.perPerson - b.perPerson);
    case 'shortest':
      return list.sort((a, b) => a.durationDays - b.durationDays || a.perPerson - b.perPerson);
    case 'soonest':
      return list.sort((a, b) => (a.nextDeparture?.startDate ?? '9999').localeCompare(b.nextDeparture?.startDate ?? '9999'));
    case 'best':
      // With a day limit, use as much of that time as possible. Then prefer
      // trips with a confirmed date, then the editors' order.
      return list.sort((a, b) => {
        const gap = f.maxDays === null ? 0 : b.durationDays - a.durationDays;
        if (gap !== 0) return gap;
        const dated = Number(Boolean(b.nextDeparture)) - Number(Boolean(a.nextDeparture));
        return dated || a.sortOrder - b.sortOrder;
      });
  }
}

/** The cheapest per-person price that would bring back at least one trip if the budget were raised. */
export function budgetNeeded(trips: FinderTrip[], f: FinderFilters): number | null {
  const prices = matchTrips(trips, { ...f, budget: null }).map((m) => m.perPerson);
  return prices.length ? Math.min(...prices) : null;
}
