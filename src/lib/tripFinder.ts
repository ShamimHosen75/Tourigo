import type { Level, Package, SceneKind } from './types';

// Data and filtering rules for the home page trip finder. The page maps every
// published package to a small FinderTrip on the server, so only what the
// filter needs crosses to the client.

export const departureCities = ['dhaka', 'chattogram', 'sylhet'] as const;
export type DepartureCity = (typeof departureCities)[number];

export const vibes = ['mountains', 'sea', 'water', 'green', 'heritage'] as const;
export type Vibe = (typeof vibes)[number];

export const sortModes = ['best', 'cheapest', 'shortest', 'soonest'] as const;
export type SortMode = (typeof sortModes)[number];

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

const cityByPickupPrefix: Record<string, DepartureCity> = {
  dhaka: 'dhaka',
  ctg: 'chattogram',
  syl: 'sylhet',
};

export type FinderTrip = {
  slug: string;
  title: string;
  region: string;
  level: Level;
  scene: SceneKind;
  vibe: Vibe;
  image?: string;
  durationDays: number;
  durationNights: number;
  price: number;
  originalPrice: number;
  /** Extra fare per person for each city the trip picks up from. */
  departureFees: Partial<Record<DepartureCity, number>>;
  nextDeparture?: { startDate: string; seatsLeft: number };
  sortOrder: number;
};

export type FinderFilters = {
  from: DepartureCity;
  budget: number | null; // per person, null = any
  maxDays: number | null; // null = any
  travellers: number;
  vibes: Vibe[];
  levels: Level[];
};

export type FinderMatch = FinderTrip & { perPerson: number; total: number };

function departureFeesFor(p: Package): FinderTrip['departureFees'] {
  const fees: FinderTrip['departureFees'] = {};
  for (const pickup of p.pickupPoints) {
    const city = cityByPickupPrefix[pickup.id.split('-')[0] ?? ''];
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
    region: p.region,
    level: p.level,
    scene: p.scene,
    vibe: vibeByScene[p.scene] ?? 'mountains',
    image: p.images[0],
    durationDays: p.durationDays,
    durationNights: p.durationNights,
    price: p.price,
    originalPrice: p.originalPrice,
    departureFees: departureFeesFor(p),
    nextDeparture: upcoming ? { startDate: upcoming.startDate, seatsLeft: upcoming.seatsLeft } : undefined,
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
