'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Bus,
  Car,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Dices,
  Flame,
  Heart,
  Home,
  Hotel,
  Landmark,
  Leaf,
  Lightbulb,
  Minus,
  Mountain,
  Plane,
  Plus,
  Share2,
  Snowflake,
  Train,
  TriangleAlert,
  Users,
  Utensils,
  Waves,
  Droplets,
  Baby,
} from 'lucide-react';
import { SmartImage } from '@/components/ui/SmartImage';
import { formatDate } from '@/lib/dates';
import {
  cityInfo,
  costSplit,
  groupSize,
  groupTypes,
  monthNames,
  sortModes,
  vibes,
  type DepartureCity,
  type FinderFilters,
  type FinderMatch,
  type GroupType,
  type SortMode,
  type Vibe,
  type Where,
} from '@/lib/tripFinder';
import { Weather } from './Weather';
import { WhatsAppIcon } from './WhatsAppIcon';

export const vibeMeta: Record<Vibe, { label: string; icon: typeof Mountain }> = {
  beach: { label: 'Beach', icon: Waves },
  hills: { label: 'Hills', icon: Mountain },
  snow: { label: 'Snow', icon: Snowflake },
  water: { label: 'Lakes & falls', icon: Droplets },
  nature: { label: 'Nature', icon: Leaf },
  heritage: { label: 'Heritage', icon: Landmark },
  adventure: { label: 'Adventure', icon: Flame },
  romantic: { label: 'Romantic', icon: Heart },
  family: { label: 'Easy & family', icon: Baby },
};
const sortLabels: Record<SortMode, string> = { best: 'Best match', cheapest: 'Cheapest', closest: 'Closest', soonest: 'Soonest' };
const groupLabels: Record<GroupType, string> = { solo: '🧍 Solo', couple: '💑 Couple', friends: '🧑‍🤝‍🧑 Friends', family: '👨‍👩‍👧 Family' };
const whereLabels: Record<Where, string> = { bangladesh: '🇧🇩 Bangladesh', abroad: '🌏 Abroad', both: 'Both' };

export type Fmt = { price: (n: number) => string; short: (n: number) => string };

/* ---------------------------------------------------------------- bits */

function Label({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-1.5 flex items-center justify-between">
      <p className="text-[11px] font-semibold text-zinc-400">{children}</p>
      {right}
    </div>
  );
}

function Pill({ on, onClick, children, className = '' }: { on: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition active:scale-95 ${
        on ? 'border-orange-500/70 bg-orange-500/15 text-orange-300' : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25'
      } ${className}`}
    >
      {children}
    </button>
  );
}

function Counter({ value, onChange, min, max, label }: { value: number; onChange: (v: number) => void; min: number; max: number; label: string }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-1.5 py-1">
      <button type="button" aria-label={`Fewer ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} className="grid h-7 w-7 place-items-center rounded-lg text-zinc-300 hover:bg-white/10 disabled:opacity-30">
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="text-sm font-bold tabular-nums">{value}</span>
      <button type="button" aria-label={`More ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)} className="grid h-7 w-7 place-items-center rounded-lg text-zinc-300 hover:bg-white/10 disabled:opacity-30">
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function Check2({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 py-1 text-[11px] text-zinc-300">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="h-3.5 w-3.5 rounded accent-orange-500" />
      {children}
    </label>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-5">
      <h4 className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">{title}</h4>
      {children}
    </div>
  );
}

/* ---------------------------------------------------------------- filters */

export function FiltersPanel({
  f,
  update,
  cities,
  longestTrip,
  monthsAhead,
  fmt,
  onReset,
}: {
  f: FinderFilters;
  update: (p: Partial<FinderFilters>) => void;
  cities: DepartureCity[];
  longestTrip: number;
  monthsAhead: { month: number; label: string }[];
  fmt: Fmt;
  onReset: () => void;
}) {
  const presets = f.budgetMode === 'person' ? [5000, 8000, 12000, 20000, 30000, 50000] : [20000, 50000, 100000, 200000];
  const max = f.budgetMode === 'person' ? 60000 : 300000;
  const step = f.budgetMode === 'person' ? 500 : 2000;
  const value = f.budget ?? max;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="font-display text-lg font-extrabold">Your trip</p>
        <button type="button" onClick={onReset} className="text-[11px] font-bold text-orange-400 hover:text-orange-300">
          Reset
        </button>
      </div>

      <div>
        <Label>Starting from</Label>
        <div className="relative">
          <select value={f.from} onChange={(e) => update({ from: e.target.value as DepartureCity })} className="w-full appearance-none rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm font-semibold outline-none focus:border-orange-500/60 [&>option]:bg-zinc-900">
            {cities.map((c) => (
              <option key={c} value={c}>
                {cityInfo[c].label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
        </div>
      </div>

      <div>
        <Label
          right={
            <div className="flex rounded-lg bg-white/5 p-0.5 text-[10px] font-bold">
              {(['person', 'group'] as const).map((m) => (
                <button key={m} type="button" aria-pressed={f.budgetMode === m} onClick={() => update({ budgetMode: m, budget: f.budget === null ? null : m === 'group' ? f.budget * f.travellers : Math.round(f.budget / f.travellers / 500) * 500 })} className={`rounded-md px-2 py-0.5 ${f.budgetMode === m ? 'bg-orange-500 text-white' : 'text-zinc-400'}`}>
                  {m === 'person' ? 'Per person' : 'Total group'}
                </button>
              ))}
            </div>
          }
        >
          Budget
        </Label>
        <p className="font-display text-2xl font-extrabold tabular-nums">
          {f.budget === null ? 'Any' : fmt.price(value)}
          <span className="ml-1 text-[11px] font-semibold text-zinc-500">{f.budgetMode === 'person' ? 'per person' : `total · ${fmt.price(Math.round(value / f.travellers))} each`}</span>
        </p>
        <input type="range" aria-label="Budget" min={step * 4} max={max} step={step} value={Math.min(value, max)} onChange={(e) => update({ budget: Number(e.target.value) >= max ? null : Number(e.target.value) })} className="mt-2 w-full accent-orange-500" />
        <div className="mt-1.5 flex flex-wrap gap-1">
          {presets.map((p) => (
            <Pill key={p} on={f.budget === p} onClick={() => update({ budget: p })} className="px-1.5 py-1 text-[10px]">
              {fmt.short(p)}
            </Pill>
          ))}
          <Pill on={f.budget === null} onClick={() => update({ budget: null })} className="px-1.5 py-1 text-[10px]">
            Any
          </Pill>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label>Days</Label>
          <Counter label="days" value={f.maxDays ?? longestTrip} min={1} max={longestTrip} onChange={(v) => update({ maxDays: v >= longestTrip ? null : v })} />
        </div>
        <div>
          <Label>Travellers</Label>
          <Counter label="travellers" value={f.travellers} min={1} max={30} onChange={(v) => update({ travellers: v, group: null })} />
        </div>
      </div>

      <div>
        <Label>When are you going?</Label>
        <div className="relative">
          <select value={f.month} onChange={(e) => update({ month: Number(e.target.value) })} className="w-full appearance-none rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm font-semibold outline-none focus:border-orange-500/60 [&>option]:bg-zinc-900">
            {monthsAhead.map((m) => (
              <option key={m.month} value={m.month}>
                {m.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
        </div>
      </div>

      <div>
        <Label>Who&apos;s going?</Label>
        <div className="grid grid-cols-2 gap-1">
          {groupTypes.map((g) => (
            <Pill key={g} on={f.group === g} onClick={() => update({ group: g, travellers: groupSize[g] })}>
              {groupLabels[g]}
            </Pill>
          ))}
        </div>
      </div>

      <div>
        <Label>Vibe (pick any)</Label>
        <div className="flex flex-wrap gap-1">
          {vibes.map((v) => {
            const Icon = vibeMeta[v].icon;
            return (
              <Pill key={v} on={f.vibes.includes(v)} onClick={() => update({ vibes: f.vibes.includes(v) ? f.vibes.filter((x) => x !== v) : [...f.vibes, v] })}>
                <Icon className="h-3 w-3" /> {vibeMeta[v].label}
              </Pill>
            );
          })}
        </div>
      </div>

      <div>
        <Label>Destination</Label>
        <div className="grid grid-cols-3 gap-1">
          {(['bangladesh', 'abroad', 'both'] as const).map((w) => (
            <Pill key={w} on={f.where === w} onClick={() => update({ where: w })} className="px-1">
              {whereLabels[w]}
            </Pill>
          ))}
        </div>
      </div>

      <div>
        <Label>Max journey (one way)</Label>
        <div className="relative">
          <select value={f.maxHours ?? 0} onChange={(e) => update({ maxHours: Number(e.target.value) || null })} className="w-full appearance-none rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm font-semibold outline-none [&>option]:bg-zinc-900">
            <option value={0}>Any</option>
            <option value={6}>Up to 6 hrs</option>
            <option value={10}>Up to 10 hrs</option>
            <option value={14}>Up to 14 hrs</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
        </div>
      </div>

      <div>
        <Label>Filters</Label>
        <Check2 on={f.hideOffSeason} onChange={(v) => update({ hideOffSeason: v })}>
          Hide off-season places
        </Check2>
        <Check2 on={f.stretchBudget} onChange={(v) => update({ stretchBudget: v })}>
          Show slightly over budget (+20%)
        </Check2>
        <Check2 on={f.datedOnly} onChange={(v) => update({ datedOnly: v })}>
          Fixed departure date only
        </Check2>
        <Check2 on={f.kidFriendly} onChange={(v) => update({ kidFriendly: v })}>
          Good with kids
        </Check2>
        <Check2 on={f.easyGoing} onChange={(v) => update({ easyGoing: v })}>
          Easy for elders (less walking)
        </Check2>
        <Check2 on={f.where === 'bangladesh'} onChange={(v) => update({ where: v ? 'bangladesh' : 'both' })}>
          No passport needed
        </Check2>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- list */

export function TripList({
  matches,
  f,
  sort,
  setSort,
  fmt,
  hovered,
  setHovered,
  onSelect,
  onShare,
  onSurprise,
  hint,
  onRaiseBudget,
}: {
  matches: FinderMatch[];
  f: FinderFilters;
  sort: SortMode;
  setSort: (s: SortMode) => void;
  fmt: Fmt;
  hovered: string | null;
  setHovered: (id: string | null) => void;
  onSelect: (id: string) => void;
  onShare: () => void;
  onSurprise: () => void;
  hint: { count: number; cheapest: number } | null;
  onRaiseBudget: (v: number) => void;
}) {
  const reduce = useReducedMotion();
  const summary = [
    `From ${cityInfo[f.from].label}`,
    f.budget !== null ? `${fmt.price(f.budget)}${f.budgetMode === 'person' ? '/person' : ' total'}` : null,
    f.maxDays !== null ? `${f.maxDays} days` : null,
    monthNames[f.month - 1],
  ]
    .filter(Boolean)
    .join(' · ');
  const raiseTo = hint ? Math.ceil((f.budgetMode === 'group' ? hint.cheapest * f.travellers : hint.cheapest) / 1000) * 1000 : 0;
  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-display text-lg font-extrabold" aria-live="polite">
            {matches.length === 0 ? 'No trips yet' : `${matches.length} ${matches.length === 1 ? 'trip' : 'trips'} for you`}
          </p>
          <p className="truncate text-[11px] text-zinc-500">{summary}</p>
        </div>
        <div className="flex shrink-0 gap-1">
          <button type="button" onClick={onShare} className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/20">
            <WhatsAppIcon className="h-3 w-3" /> Share
          </button>
          <button type="button" onClick={onSurprise} disabled={matches.length === 0} className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] font-bold text-zinc-200 hover:bg-white/10 disabled:opacity-40">
            <Dices className="h-3 w-3" /> Surprise me
          </button>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-1 border-b border-white/5 pb-2 text-[11px]">
        <span className="mr-1 text-zinc-500">Sort</span>
        {sortModes.map((m) => (
          <button key={m} type="button" aria-pressed={sort === m} onClick={() => setSort(m)} className={`rounded-md px-2 py-1 font-bold transition ${sort === m ? 'bg-orange-500/15 text-orange-300' : 'text-zinc-400 hover:text-white'}`}>
            {sortLabels[m]}
          </button>
        ))}
      </div>

      {matches.length === 0 && (
        <div className="mt-8 text-center">
          <p className="font-bold">Nothing fits all your filters 😕</p>
          {hint ? (
            <>
              <p className="mt-1 text-xs text-zinc-400">
                {hint.count} {hint.count === 1 ? 'trip needs' : 'trips need'} a bigger budget. Cheapest starts at <span className="font-bold text-orange-300">{fmt.price(hint.cheapest)}</span>/person.
              </p>
              <button type="button" onClick={() => onRaiseBudget(raiseTo)} className="mt-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-2 text-xs font-extrabold text-zinc-950">
                Set budget to {fmt.price(raiseTo)}
              </button>
            </>
          ) : (
            <p className="mt-1 text-xs text-zinc-400">Try fewer filters, another month or another starting city.</p>
          )}
          <Link href="/contact" className="mt-3 block text-[11px] font-bold text-zinc-400 underline-offset-2 hover:underline">
            Or ask us for a custom tour
          </Link>
        </div>
      )}

      <ul className="mt-2 space-y-1.5">
        <AnimatePresence initial={false} mode="popLayout">
          {matches.map((m) => (
            <motion.li key={m.slug} layout={!reduce} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0 }} transition={{ duration: 0.2 }}>
              <button
                type="button"
                onMouseEnter={() => setHovered(m.slug)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(m.slug)}
                onBlur={() => setHovered(null)}
                onClick={() => onSelect(m.slug)}
                className={`flex w-full gap-3 rounded-xl border p-2.5 text-left transition ${hovered === m.slug ? 'border-orange-500/50 bg-orange-500/[0.06]' : 'border-white/5 bg-white/[0.02] hover:border-white/15'}`}
              >
                <SmartImage src={m.image} scene={m.scene} seed={m.slug} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" loading="lazy" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold">{m.title}</span>
                      <span className="block truncate text-[11px] text-zinc-500">{m.region}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-sm font-extrabold tabular-nums">{fmt.price(m.perPerson)}</span>
                      <span className="block text-[9px] text-zinc-500">per person</span>
                    </span>
                  </span>
                  <span className="mt-1.5 flex flex-wrap gap-1 text-[10px] font-bold">
                    <span className="rounded bg-orange-500/15 px-1.5 py-0.5 text-orange-300">{m.match}% match</span>
                    <span className="inline-flex items-center gap-0.5 rounded bg-white/5 px-1.5 py-0.5 text-zinc-300">
                      {m.hours === null ? <Plane className="h-2.5 w-2.5" /> : <Bus className="h-2.5 w-2.5" />}
                      {m.hours === null ? 'Flight' : `~${m.hours} hrs`}
                    </span>
                    {m.feel && <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-sky-300">{m.feel}</span>}
                    <span className={`rounded px-1.5 py-0.5 ${m.inSeason ? 'bg-emerald-500/10 text-emerald-300' : 'bg-zinc-500/15 text-zinc-400'}`}>{m.inSeason ? 'Best season' : 'Off season'}</span>
                    {m.overBy > 0 ? <span className="rounded bg-rose-500/10 px-1.5 py-0.5 text-rose-300">{fmt.price(m.overBy)} over</span> : f.budget !== null && <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-emerald-300">Within budget</span>}
                  </span>
                </span>
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}

/* ---------------------------------------------------------------- detail */

export function TripDetail({ trip, f, fmt, setTravellers, onBack, onShare }: { trip: FinderMatch; f: FinderFilters; fmt: Fmt; setTravellers: (n: number) => void; onBack: () => void; onShare: () => void }) {
  const [copied, setCopied] = useState(false);
  const split = costSplit(trip);
  const totalSplit = split.reduce((s, x) => s + x.amount, 0);
  const saved = Math.max(0, trip.originalPrice - trip.price) * f.travellers;
  const place = trip.title.split(/[&(,]/)[0]!.trim();
  const q = encodeURIComponent(`${place} ${trip.region}`);
  const pickups = trip.pickups.filter((p) => p.city === f.from || p.city === null);

  const planText = () =>
    [
      `${trip.title} (${trip.durationDays}D/${trip.durationNights}N) from ${cityInfo[f.from].label}`,
      `${fmt.price(trip.perPerson)} per person · ${fmt.price(trip.total)} for ${f.travellers}`,
      ...trip.itinerary.map((d) => `Day ${d.day}: ${d.title}`),
      '',
      `${window.location.origin}/packages/${trip.slug}`,
    ].join('\n');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(planText());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: nothing to do */
    }
  };

  return (
    <div>
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-400 hover:text-white">
        <ArrowLeft className="h-3.5 w-3.5" /> All trips
      </button>
      <div className="mt-3 flex gap-3">
        <SmartImage src={trip.image} scene={trip.scene} seed={trip.slug} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
        <div className="min-w-0">
          <h3 className="font-display text-xl font-extrabold leading-tight">{trip.title}</h3>
          <p className="mt-0.5 text-[11px] text-zinc-400">
            {trip.region} · {trip.inSeason ? `Good in ${monthNames[f.month - 1]}` : `Off season in ${monthNames[f.month - 1]}`} · {trip.match}% match
          </p>
        </div>
      </div>
      {trip.tagline && <p className="mt-2 text-xs leading-relaxed text-zinc-300">{trip.tagline}</p>}

      <div className="mt-3 grid grid-cols-3 gap-1.5">
        <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-2">
          <p className="text-[10px] text-zinc-400">Per person</p>
          <p className="font-display text-lg font-extrabold tabular-nums text-orange-300">{fmt.price(trip.perPerson)}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2">
          <p className="text-[10px] text-zinc-400">Group of {f.travellers}</p>
          <p className="font-display text-lg font-extrabold tabular-nums">{fmt.price(trip.total)}</p>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2">
          <p className="text-[10px] text-zinc-400">You save</p>
          <p className="font-display text-lg font-extrabold tabular-nums text-emerald-300">{fmt.price(saved)}</p>
        </div>
      </div>

      <Section title="Where your money goes">
        <div className="flex h-2.5 overflow-hidden rounded-full">
          {split.map((s) => (
            <span key={s.label} style={{ width: `${(s.amount / totalSplit) * 100}%`, background: s.color }} />
          ))}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
          {split.map((s) => (
            <p key={s.label} className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1.5 text-zinc-300">
                <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} /> {s.label}
              </span>
              <span className="font-bold tabular-nums">{fmt.price(s.amount)}</span>
            </p>
          ))}
        </div>
        <p className="mt-1.5 text-[10px] text-zinc-500">Estimated split of the package price per person. Pickup fare from {cityInfo[f.from].label} included.</p>
      </Section>

      {trip.coords && (
        <Weather coords={trip.coords} place={place} />
      )}

      <Section title="How to get there">
        <ul className="space-y-1.5">
          {pickups.map((p) => (
            <li key={p.name} className="flex items-center gap-2.5 rounded-xl border border-white/5 bg-white/[0.02] p-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/5 text-zinc-300">{p.city ? <Bus className="h-4 w-4" /> : <Car className="h-4 w-4" />}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold">{p.name}</span>
                <span className="block truncate text-[10px] text-zinc-500">
                  {p.detail} · {p.time}
                </span>
              </span>
              <span className="shrink-0 text-right text-[11px] font-bold tabular-nums">
                {p.fee > 0 ? `+${fmt.price(p.fee)}` : p.fee < 0 ? `−${fmt.price(-p.fee)}` : 'Included'}
                <span className="block text-[9px] font-normal text-zinc-500">per person</span>
              </span>
            </li>
          ))}
          {trip.hours !== null && (
            <li className="flex items-center gap-2 px-1 text-[10px] text-zinc-500">
              <Clock className="h-3 w-3" /> About {trip.hours} hrs one way by road from {cityInfo[f.from].label}.
            </li>
          )}
        </ul>
      </Section>

      <Section title="Check live prices">
        <div className="grid grid-cols-2 gap-1.5 text-[11px] font-bold">
          {[
            { label: 'Buses · Shohoz', href: 'https://www.shohoz.com/bus-tickets', icon: Bus },
            { label: 'Trains · Bangladesh Railway', href: 'https://eticket.railway.gov.bd/', icon: Train },
            { label: 'Flights · Google', href: `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${cityInfo[f.from].label} to ${place}`)}`, icon: Plane },
            { label: 'Hotels · Booking.com', href: `https://www.booking.com/searchresults.html?ss=${q}`, icon: Hotel },
          ].map((l) => (
            <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-2 text-zinc-200 hover:border-orange-500/40">
              <l.icon className="h-3.5 w-3.5 shrink-0 text-orange-400" /> <span className="truncate">{l.label}</span>
            </a>
          ))}
        </div>
      </Section>

      <Section title="Where to stay">
        <ul className="space-y-1.5">
          {[
            { label: 'Resorts & cottages', note: 'Live prices on Booking.com', href: `https://www.booking.com/searchresults.html?ss=${q}`, icon: Building2 },
            { label: 'Hotels', note: 'Live prices on Agoda', href: `https://www.agoda.com/search?textToSearch=${q}`, icon: Hotel },
            { label: 'Homestays', note: 'Live prices on Airbnb', href: `https://www.airbnb.com/s/${q}/homes`, icon: Home },
          ].map((l) => (
            <li key={l.label}>
              <a href={l.href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 rounded-xl border border-white/5 bg-white/[0.02] p-2 hover:border-white/20">
                <l.icon className="h-4 w-4 text-zinc-400" />
                <span className="flex-1">
                  <span className="block text-xs font-bold">{l.label}</span>
                  <span className="block text-[10px] text-zinc-500">{l.note}</span>
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-zinc-500" />
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-1.5 text-[10px] text-zinc-500">Stays are already included in the package. These links are for extra nights.</p>
      </Section>

      <Section title="Day by day">
        <ol className="space-y-3">
          {trip.itinerary.map((d) => (
            <li key={d.day} className="relative pl-5">
              <span className="absolute left-0 top-0.5 h-3 w-3 rounded-full border-2 border-orange-500" />
              <p className="text-xs font-extrabold text-orange-300">
                Day {d.day} · <span className="text-white">{d.title}</span>
              </p>
              <ul className="mt-1 space-y-0.5">
                {d.items.map((it) => (
                  <li key={it} className="text-[11px] text-zinc-400">
                    • {it}
                  </li>
                ))}
              </ul>
              {(d.meals || d.stay) && (
                <p className="mt-1 text-[10px] text-zinc-500">
                  {d.meals && `🍽 ${d.meals}`}
                  {d.meals && d.stay && ' · '}
                  {d.stay && `🛏 ${d.stay}`}
                </p>
              )}
            </li>
          ))}
          {trip.itinerary.length === 0 && <li className="text-[11px] text-zinc-500">The full day plan is shared when you book.</li>}
        </ol>
      </Section>

      {trip.mustEat.length > 0 && (
        <Section title="Must eat">
          <div className="flex flex-wrap gap-1">
            {trip.mustEat.map((x) => (
              <span key={x} className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-[11px] text-zinc-200">
                <Utensils className="h-3 w-3 text-orange-400" /> {x}
              </span>
            ))}
          </div>
        </Section>
      )}

      {trip.tips.length > 0 && (
        <Section title="Pro tips">
          <ul className="space-y-1">
            {trip.tips.map((x) => (
              <li key={x} className="flex gap-1.5 text-[11px] text-zinc-300">
                <Lightbulb className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" /> {x}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {trip.avoid.length > 0 && (
        <Section title="Avoid this">
          <ul className="space-y-1">
            {trip.avoid.map((x) => (
              <li key={x} className="flex gap-1.5 text-[11px] text-zinc-300">
                <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0 text-rose-400" /> {x}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {trip.inclusions.length > 0 && (
        <Section title="Included in the package">
          <ul className="grid gap-1">
            {trip.inclusions.map((i) => (
              <li key={i} className="flex gap-1.5 text-[11px] text-zinc-300">
                <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" /> {i}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Split with friends">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold">
              <Users className="h-3.5 w-3.5" /> How many people?
            </span>
            <div className="w-28">
              <Counter label="people" value={f.travellers} min={1} max={30} onChange={setTravellers} />
            </div>
          </div>
          <p className="mt-2 flex justify-between text-xs text-zinc-400">
            Each person pays <span className="font-bold tabular-nums text-white">{fmt.price(trip.perPerson)}</span>
          </p>
          <p className="mt-0.5 flex justify-between text-xs text-zinc-400">
            Total trip cost <span className="font-bold tabular-nums text-white">{fmt.price(trip.total)}</span>
          </p>
          {trip.nextDeparture && <p className="mt-1 text-[10px] text-zinc-500">Next group leaves {formatDate(trip.nextDeparture.startDate)}{trip.nextDeparture.seatsLeft <= 5 ? `, only ${trip.nextDeparture.seatsLeft} seats left` : ''}.</p>}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <button type="button" onClick={onShare} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2.5 text-xs font-extrabold text-white hover:brightness-105">
            <WhatsAppIcon className="h-4 w-4" /> Share on WhatsApp
          </button>
          <button type="button" onClick={copy} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs font-bold hover:bg-white/10">
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />} {copied ? 'Copied' : 'Copy plan & link'}
          </button>
        </div>
      </Section>

      <div className="mt-4 flex items-center gap-3 rounded-2xl border border-orange-500/30 bg-orange-500/10 p-3">
        <Share2 className="h-5 w-5 shrink-0 text-orange-300" />
        <div className="flex-1">
          <p className="text-xs font-extrabold">Want us to book it for you?</p>
          <p className="text-[10px] text-zinc-400">Send a booking request. No payment now, our team calls you within 24 hours.</p>
        </div>
        <Link href={`/packages/${trip.slug}`} className="shrink-0 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-2 text-[11px] font-extrabold text-zinc-950">
          Request booking
        </Link>
      </div>
      <p className="mt-3 text-[9px] leading-relaxed text-zinc-600">Package prices are Tourigo&apos;s published prices. The money split, journey time and season are estimates to help you plan.</p>
    </div>
  );
}
