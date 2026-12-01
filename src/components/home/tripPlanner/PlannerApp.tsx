'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Bus, CalendarDays, Check, ChevronDown, Droplets, Landmark, MapPin, Minus, Mountain, Plus, RotateCcw, SlidersHorizontal, Trees, Users, Waves, X } from 'lucide-react';
import type { Level } from '@/lib/types';
import { SmartImage } from '@/components/ui/SmartImage';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { formatDate } from '@/lib/dates';
import { siteConfig } from '@/config/site';
import {
  budgetNeeded,
  cityInfo,
  groupSize,
  groupTypes,
  matchTrips,
  sortMatches,
  sortModes,
  vibes,
  type DepartureCity,
  type FinderFilters,
  type FinderMatch,
  type FinderTrip,
  type GroupType,
  type SortMode,
  type Vibe,
} from '@/lib/tripFinder';
import { PlannerMap } from './PlannerMap';
import { WhatsAppIcon } from './WhatsAppIcon';

const vibeMeta: Record<Vibe, { label: string; icon: typeof Mountain }> = {
  mountains: { label: 'Hills', icon: Mountain },
  sea: { label: 'Sea', icon: Waves },
  water: { label: 'Lakes & falls', icon: Droplets },
  green: { label: 'Forest & tea', icon: Trees },
  heritage: { label: 'Heritage', icon: Landmark },
};
const sortLabels: Record<SortMode, string> = { best: 'Best', cheapest: 'Cheapest', shortest: 'Shortest', soonest: 'Soonest' };
const groupLabels: Record<GroupType, string> = { solo: 'Solo', couple: 'Couple', friends: 'Friends', family: 'Family' };
const levels: Level[] = ['Beginner', 'Moderate', 'Challenging'];
const BUDGET_STEP = 500;

export type PlannerStart = { from: DepartureCity; budget: number | null; days: number | null };

function toggle<T>(list: T[], item: T) {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

function Segmented<T extends string>({ options, value, onChange, label }: { options: readonly T[]; value: T | null; onChange: (v: T) => void; label: (v: T) => string }) {
  return (
    <div className="grid gap-1 rounded-xl bg-slate-100 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={value === o} onClick={() => onChange(o)} className={`rounded-lg px-1.5 py-1.5 text-xs font-bold transition ${value === o ? 'bg-white text-accent-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
          {label(o)}
        </button>
      ))}
    </div>
  );
}

function Counter({ value, onChange, min, max, label, display }: { value: number; onChange: (v: number) => void; min: number; max: number; label: string; display?: string }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-200 px-2 py-1.5">
      <button type="button" aria-label={`Less ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} className="grid h-7 w-7 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30">
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="text-sm font-bold tabular-nums text-slate-900">{display ?? value}</span>
      <button type="button" aria-label={`More ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)} className="grid h-7 w-7 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30">
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function Toggle({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center gap-2.5 py-1 text-left text-xs font-medium text-slate-600">
      <span className={`relative h-4 w-7 shrink-0 rounded-full transition-colors ${on ? 'bg-accent-500' : 'bg-slate-300'}`}>
        <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-3.5' : 'translate-x-0.5'}`} />
      </span>
      {children}
    </button>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">{children}</p>;
}

/** Full-screen planner: filters on the left, a live map in the middle, trips and the day-by-day plan on the right. */
export function PlannerApp({ trips, start, onClose }: { trips: FinderTrip[]; start: PlannerStart; onClose: () => void }) {
  const { formatPrice, formatNumber } = useLanguage();
  const reduceMotion = useReducedMotion();

  const priceCeiling = useMemo(() => {
    const top = Math.max(0, ...trips.map((tr) => tr.price + Math.max(0, ...Object.values(tr.departureFees).map((v) => v ?? 0))));
    return Math.max(BUDGET_STEP * 4, Math.ceil(top / BUDGET_STEP) * BUDGET_STEP);
  }, [trips]);
  const priceFloor = useMemo(() => Math.max(BUDGET_STEP, Math.floor(Math.min(...trips.map((tr) => tr.price), priceCeiling) / BUDGET_STEP) * BUDGET_STEP), [trips, priceCeiling]);
  const longestTrip = useMemo(() => Math.max(1, ...trips.map((tr) => tr.durationDays)), [trips]);
  const cities = useMemo(() => (Object.keys(cityInfo) as DepartureCity[]).filter((c) => trips.some((tr) => tr.departureFees[c] !== undefined)), [trips]);

  const initial: FinderFilters = {
    from: cities.includes(start.from) ? start.from : (cities[0] ?? 'dhaka'),
    budget: start.budget,
    maxDays: start.days !== null && start.days < longestTrip ? Math.max(1, start.days) : null,
    travellers: 2,
    vibes: [],
    levels: [],
    datedOnly: false,
    dealsOnly: false,
  };
  const [filters, setFilters] = useState<FinderFilters>(initial);
  const [group, setGroup] = useState<GroupType | null>('couple');
  const [sort, setSort] = useState<SortMode>('best');
  const [hovered, setHovered] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const update = (patch: Partial<FinderFilters>) => setFilters((f) => ({ ...f, ...patch }));

  const matches = useMemo(() => sortMatches(matchTrips(trips, filters), sort, filters), [trips, filters, sort]);
  const selected = matches.find((m) => m.slug === selectedId) ?? null;
  const raiseTo = matches.length === 0 && filters.budget !== null ? budgetNeeded(trips, filters) : null;
  const origin = cityInfo[filters.from];

  useEffect(() => {
    if (selectedId && !selected) setSelectedId(null);
  }, [selectedId, selected]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (selectedId) setSelectedId(null);
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, selectedId]);

  const pins = useMemo(
    () => matches.filter((m) => m.coords).map((m) => ({ id: m.slug, label: m.title.split(/[&(,]/)[0]!.trim(), price: formatPrice(m.perPerson), coords: m.coords! })),
    [matches, formatPrice],
  );

  const share = (trip?: FinderMatch) => {
    const url = `${window.location.origin}/?from=${filters.from}${filters.budget ? `&budget=${filters.budget}` : ''}${filters.maxDays ? `&days=${filters.maxDays}` : ''}#trip-planner`;
    const lines = trip
      ? [
          `${trip.title}, ${trip.durationDays}D/${trip.durationNights}N from ${origin.label}`,
          `${formatPrice(trip.perPerson)} per person, ${formatPrice(trip.total)} for ${filters.travellers}`,
          ...trip.itinerary.map((d) => `Day ${d.day}: ${d.title}`),
          '',
          `${window.location.origin}/packages/${trip.slug}`,
        ]
      : [
          `Trip ideas from ${origin.label}${filters.budget ? ` under ${formatPrice(filters.budget)} each` : ''}:`,
          ...matches.slice(0, 5).map((m) => `• ${m.title}, ${m.durationDays}D, ${formatPrice(m.perPerson)}`),
          '',
          url,
        ];
    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener,noreferrer');
  };

  const daysValue = filters.maxDays ?? longestTrip;
  const budgetValue = filters.budget ?? priceCeiling;

  const filtersPanel = (
    <div className="space-y-5">
      <div>
        <FieldLabel>Starting from</FieldLabel>
        <div className="relative">
          <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent-500" />
          <select value={filters.from} onChange={(e) => update({ from: e.target.value as DepartureCity })} className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-8 text-sm font-semibold text-slate-900 outline-none focus:border-accent-400 focus:ring-4 focus:ring-accent-400/20">
            {cities.map((c) => (
              <option key={c} value={c}>
                {cityInfo[c].label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <FieldLabel>Budget</FieldLabel>
          <button type="button" onClick={() => update({ budget: null })} className={`mb-1.5 text-[11px] font-bold ${filters.budget === null ? 'text-accent-600' : 'text-slate-400 hover:text-accent-600'}`}>
            No limit
          </button>
        </div>
        <p className="font-display text-2xl font-extrabold tabular-nums text-slate-900">
          {filters.budget === null ? 'Any' : formatPrice(budgetValue)} <span className="text-xs font-semibold text-slate-400">per person</span>
        </p>
        <input
          type="range"
          aria-label="Budget per person"
          min={priceFloor}
          max={priceCeiling}
          step={BUDGET_STEP}
          value={Math.min(Math.max(budgetValue, priceFloor), priceCeiling)}
          onChange={(e) => {
            const v = Number(e.target.value);
            update({ budget: v >= priceCeiling ? null : v });
          }}
          className="mt-2 w-full accent-accent-500"
        />
        <div className="mt-1 flex flex-wrap gap-1">
          {[5000, 8000, 12000, 20000]
            .filter((p) => p > priceFloor && p < priceCeiling)
            .map((p) => (
              <button key={p} type="button" onClick={() => update({ budget: p })} className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${filters.budget === p ? 'bg-accent-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                {formatPrice(p)}
              </button>
            ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <FieldLabel>Days</FieldLabel>
          <Counter label="days" value={daysValue} min={1} max={longestTrip} display={filters.maxDays === null ? 'Any' : `≤ ${formatNumber(daysValue)}`} onChange={(v) => update({ maxDays: v >= longestTrip ? null : v })} />
        </div>
        <div>
          <FieldLabel>Travellers</FieldLabel>
          <Counter
            label="travellers"
            value={filters.travellers}
            min={1}
            max={20}
            display={formatNumber(filters.travellers)}
            onChange={(v) => {
              update({ travellers: v });
              setGroup(null);
            }}
          />
        </div>
      </div>

      <div>
        <FieldLabel>Who&apos;s going?</FieldLabel>
        <Segmented
          options={groupTypes}
          value={group}
          label={(g) => groupLabels[g]}
          onChange={(g) => {
            setGroup(g);
            update({ travellers: groupSize[g] });
          }}
        />
      </div>

      <div>
        <FieldLabel>Mood</FieldLabel>
        <div className="flex flex-wrap gap-1.5">
          {vibes.map((v) => {
            const Icon = vibeMeta[v].icon;
            const on = filters.vibes.includes(v);
            return (
              <button key={v} type="button" aria-pressed={on} onClick={() => update({ vibes: toggle(filters.vibes, v) })} className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-bold transition ${on ? 'border-accent-500 bg-accent-500/10 text-accent-600' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>
                <Icon className="h-3.5 w-3.5" />
                {vibeMeta[v].label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <FieldLabel>Fitness</FieldLabel>
        <div className="flex flex-wrap gap-1.5">
          {levels.map((l) => {
            const on = filters.levels.includes(l);
            return (
              <button key={l} type="button" aria-pressed={on} onClick={() => update({ levels: toggle(filters.levels, l) })} className={`rounded-lg border px-2 py-1.5 text-[11px] font-bold transition ${on ? 'border-accent-500 bg-accent-500/10 text-accent-600' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>
                {l}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <FieldLabel>More filters</FieldLabel>
        <Toggle on={filters.datedOnly} onChange={(v) => update({ datedOnly: v })}>
          Only trips with a fixed departure date
        </Toggle>
        <Toggle on={filters.dealsOnly} onChange={(v) => update({ dealsOnly: v })}>
          Only discounted trips
        </Toggle>
      </div>

      <button
        type="button"
        onClick={() => {
          setFilters({ ...initial, budget: null, maxDays: null });
          setGroup('couple');
        }}
        className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-accent-600"
      >
        <RotateCcw className="h-3 w-3" /> Reset filters
      </button>
    </div>
  );

  const list = (
    <div>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-display text-lg font-extrabold text-slate-900" aria-live="polite">
            {formatNumber(matches.length)} {matches.length === 1 ? 'trip' : 'trips'} for you
          </p>
          <p className="text-[11px] text-slate-500">
            From {origin.label}
            {filters.budget !== null && ` · under ${formatPrice(filters.budget)}`}
            {filters.maxDays !== null && ` · up to ${filters.maxDays} days`} · prices per person incl. pickup
          </p>
        </div>
        {matches.length > 0 && (
          <button type="button" onClick={() => share()} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-bold text-slate-600 hover:border-emerald-300 hover:text-emerald-600">
            <WhatsAppIcon className="h-3.5 w-3.5" /> Share
          </button>
        )}
      </div>
      <div className="mt-3 flex gap-1 border-b border-slate-100 pb-2">
        {sortModes.map((m) => (
          <button key={m} type="button" aria-pressed={sort === m} onClick={() => setSort(m)} className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${sort === m ? 'bg-accent-500/10 text-accent-600' : 'text-slate-500 hover:text-slate-900'}`}>
            {sortLabels[m]}
          </button>
        ))}
      </div>

      <ul className="mt-2 space-y-1.5">
        <AnimatePresence initial={false} mode="popLayout">
          {matches.map((m) => (
            <motion.li key={m.slug} layout={!reduceMotion} initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0 }} transition={{ duration: 0.2 }}>
              <button
                type="button"
                onMouseEnter={() => setHovered(m.slug)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(m.slug)}
                onBlur={() => setHovered(null)}
                onClick={() => setSelectedId(m.slug)}
                className={`flex w-full gap-3 rounded-xl border p-2 text-left transition ${hovered === m.slug ? 'border-accent-400 bg-accent-500/5' : 'border-transparent hover:bg-slate-50'}`}
              >
                <SmartImage src={m.image} scene={m.scene} seed={m.slug} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" loading="lazy" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className="truncate text-sm font-bold text-slate-900">{m.title}</span>
                    <span className="shrink-0 text-sm font-extrabold tabular-nums text-slate-900">{formatPrice(m.perPerson)}</span>
                  </span>
                  <span className="block truncate text-[11px] text-slate-500">
                    {m.region} · {m.durationDays}D/{m.durationNights}N
                  </span>
                  <span className="mt-1 flex flex-wrap gap-1 text-[10px] font-bold">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">{m.level}</span>
                    {m.nextDeparture ? (
                      <span className={`rounded px-1.5 py-0.5 ${m.nextDeparture.seatsLeft <= 5 ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-700'}`}>
                        {formatDate(m.nextDeparture.startDate)}
                        {m.nextDeparture.seatsLeft <= 5 && ` · ${m.nextDeparture.seatsLeft} left`}
                      </span>
                    ) : (
                      <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-700">Dates on request</span>
                    )}
                    {m.originalPrice > m.price && <span className="rounded bg-sky-50 px-1.5 py-0.5 text-sky-700">Save {formatPrice(m.originalPrice - m.price)}</span>}
                  </span>
                </span>
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      {matches.length === 0 && (
        <div className="mt-6 rounded-2xl bg-slate-50 p-5 text-center">
          <p className="font-bold text-slate-900">No trips match yet</p>
          <p className="mt-1 text-xs text-slate-500">Loosen a filter, or let us plan something just for you.</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {raiseTo !== null && (
              <button type="button" onClick={() => update({ budget: Math.ceil(raiseTo / BUDGET_STEP) * BUDGET_STEP })} className="rounded-lg bg-accent-500 px-3 py-2 text-xs font-bold text-white">
                Raise budget to {formatPrice(Math.ceil(raiseTo / BUDGET_STEP) * BUDGET_STEP)}
              </button>
            )}
            <Link href="/contact" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700">
              Ask for a custom tour
            </Link>
          </div>
        </div>
      )}
    </div>
  );

  const detail = selected && (
    <div>
      <button type="button" onClick={() => setSelectedId(null)} className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-accent-600">
        <ArrowLeft className="h-3.5 w-3.5" /> All trips
      </button>
      <div className="mt-3 flex gap-3">
        <SmartImage src={selected.image} scene={selected.scene} seed={selected.slug} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
        <div className="min-w-0">
          <h3 className="font-display text-xl font-extrabold leading-tight text-slate-900">{selected.title}</h3>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {selected.region} · {selected.durationDays} days, {selected.durationNights} nights · {selected.level}
          </p>
        </div>
      </div>
      {selected.tagline && <p className="mt-2 text-xs leading-relaxed text-slate-600">{selected.tagline}</p>}

      <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
        <div className="rounded-xl bg-accent-500/10 p-2">
          <p className="text-[10px] font-semibold text-slate-500">Per person</p>
          <p className="font-display text-base font-extrabold tabular-nums text-accent-600">{formatPrice(selected.perPerson)}</p>
        </div>
        <div className="rounded-xl bg-slate-100 p-2">
          <p className="text-[10px] font-semibold text-slate-500">For {filters.travellers}</p>
          <p className="font-display text-base font-extrabold tabular-nums text-slate-900">{formatPrice(selected.total)}</p>
        </div>
        <div className="rounded-xl bg-emerald-50 p-2">
          <p className="text-[10px] font-semibold text-slate-500">You save</p>
          <p className="font-display text-base font-extrabold tabular-nums text-emerald-600">{formatPrice(Math.max(0, selected.originalPrice - selected.price) * filters.travellers)}</p>
        </div>
      </div>

      <h4 className="mt-5 text-[11px] font-bold uppercase tracking-wider text-slate-500">How you get there</h4>
      <ul className="mt-1.5 space-y-1.5">
        {selected.pickups
          .filter((p) => p.city === filters.from || p.city === null)
          .map((p) => (
            <li key={p.name} className="flex items-center gap-2.5 rounded-xl border border-slate-100 p-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
                <Bus className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold text-slate-900">{p.name}</span>
                <span className="block truncate text-[11px] text-slate-500">
                  {p.detail} · {p.time}
                </span>
              </span>
              <span className="shrink-0 text-[11px] font-bold tabular-nums text-slate-600">{p.fee > 0 ? `+${formatPrice(p.fee)}` : p.fee < 0 ? `−${formatPrice(-p.fee)}` : 'Included'}</span>
            </li>
          ))}
      </ul>

      <h4 className="mt-5 text-[11px] font-bold uppercase tracking-wider text-slate-500">Day by day</h4>
      <ol className="relative mt-2 space-y-3 border-l-2 border-dashed border-slate-200 pl-4">
        {selected.itinerary.map((d) => (
          <li key={d.day} className="relative">
            <span className="absolute -left-[23px] top-0.5 grid h-3.5 w-3.5 place-items-center rounded-full bg-accent-500 ring-4 ring-white" />
            <p className="text-xs font-extrabold text-slate-900">
              Day {d.day}: {d.title}
            </p>
            {d.summary && <p className="mt-0.5 text-[11px] text-slate-500">{d.summary}</p>}
            <ul className="mt-1 space-y-0.5">
              {d.items.map((it) => (
                <li key={it} className="text-[11px] text-slate-600">
                  • {it}
                </li>
              ))}
            </ul>
            {(d.meals || d.stay) && (
              <p className="mt-1 text-[10px] font-semibold text-slate-400">
                {d.meals && `Meals: ${d.meals}`}
                {d.meals && d.stay && ' · '}
                {d.stay && `Stay: ${d.stay}`}
              </p>
            )}
          </li>
        ))}
        {selected.itinerary.length === 0 && <li className="text-[11px] text-slate-500">The full plan is shared when you book.</li>}
      </ol>

      {selected.inclusions.length > 0 && (
        <>
          <h4 className="mt-5 text-[11px] font-bold uppercase tracking-wider text-slate-500">Included</h4>
          <ul className="mt-1.5 grid gap-1">
            {selected.inclusions.map((i) => (
              <li key={i} className="flex items-start gap-1.5 text-[11px] text-slate-600">
                <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" /> {i}
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-5 rounded-2xl border border-slate-200 p-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <Users className="h-3.5 w-3.5" /> How many of you?
          </span>
          <div className="w-28">
            <Counter
              label="travellers"
              value={filters.travellers}
              min={1}
              max={20}
              onChange={(v) => {
                update({ travellers: v });
                setGroup(null);
              }}
            />
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between text-xs">
          <span className="text-slate-500">
            {formatPrice(selected.perPerson)} × {filters.travellers}
          </span>
          <span className="font-display text-lg font-extrabold tabular-nums text-slate-900">{formatPrice(selected.total)}</span>
        </div>
        {selected.nextDeparture && (
          <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
            <CalendarDays className="h-3 w-3" /> Next group leaves {formatDate(selected.nextDeparture.startDate)}
          </p>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => share(selected)} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2.5 text-xs font-bold text-white hover:brightness-105">
            <WhatsAppIcon className="h-4 w-4" /> Share plan
          </button>
          <Link href={`/packages/${selected.slug}`} className="inline-flex items-center justify-center rounded-xl bg-accent-500 px-3 py-2.5 text-xs font-bold text-white hover:bg-accent-600">
            Request booking
          </Link>
        </div>
        <p className="mt-2 text-[10px] text-slate-400">No payment now. Our team calls you within 24 hours to confirm.</p>
      </div>
    </div>
  );

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Trip planner"
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduceMotion ? undefined : { opacity: 0 }}
      className="fixed inset-0 z-[100] flex flex-col bg-white"
    >
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 px-4">
        <div className="flex items-center gap-2">
          <span className="font-script text-2xl font-bold leading-none">
            <span className="text-brand-500">{siteConfig.logoText[0]}</span>
            <span className="text-accent-500">{siteConfig.logoText[1]}</span>
          </span>
          <span className="rounded-full bg-accent-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent-600">Trip planner</span>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setFiltersOpen((o) => !o)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-600 lg:hidden">
            <SlidersHorizontal className="h-3.5 w-3.5" /> Filters
          </button>
          <button type="button" onClick={onClose} aria-label="Close planner" className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900">
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,40vh)_minmax(0,1fr)] lg:grid-cols-[290px_minmax(0,1fr)_380px] lg:grid-rows-1">
        {/* filters: sidebar on desktop, slide-over on phones */}
        <aside className={`${filtersOpen ? 'fixed inset-x-0 bottom-0 top-14 z-40 block' : 'hidden'} overflow-y-auto border-r border-slate-200 bg-white p-4 lg:static lg:block`}>
          <div className="mb-4 flex items-center justify-between">
            <p className="font-display text-base font-extrabold text-slate-900">Your trip</p>
            <button type="button" onClick={() => setFiltersOpen(false)} className="rounded-lg bg-accent-500 px-3 py-1.5 text-xs font-bold text-white lg:hidden">
              Show {matches.length} trips
            </button>
          </div>
          {filtersPanel}
        </aside>

        <div className="relative min-h-0 min-w-0">
          <PlannerMap origin={origin.coords} originLabel={origin.label} pins={pins} activeId={hovered} selectedId={selectedId} onHover={setHovered} onSelect={setSelectedId} />
        </div>

        <section className="min-h-0 overflow-y-auto border-t border-slate-200 bg-white p-4 lg:border-l lg:border-t-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={selected ? selected.slug : 'list'} initial={reduceMotion ? false : { opacity: 0, x: selected ? 16 : -16 }} animate={{ opacity: 1, x: 0 }} exit={reduceMotion ? undefined : { opacity: 0 }} transition={{ duration: 0.18 }}>
              {selected ? detail : list}
            </motion.div>
          </AnimatePresence>
        </section>
      </div>
    </motion.div>
  );
}
