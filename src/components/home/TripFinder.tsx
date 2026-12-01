'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, CalendarDays, Droplets, Landmark, MapPin, Minus, Mountain, Plus, RotateCcw, Trees, Users, Wallet, Waves } from 'lucide-react';
import type { Level } from '@/lib/types';
import { SectionBadge } from '@/components/ui/SectionBadge';
import { SmartImage } from '@/components/ui/SmartImage';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { formatDate } from '@/lib/dates';
import {
  budgetNeeded,
  departureCities,
  matchTrips,
  sortMatches,
  sortModes,
  vibes,
  type DepartureCity,
  type FinderFilters,
  type FinderTrip,
  type SortMode,
  type Vibe,
} from '@/lib/tripFinder';

const cityLabels: Record<DepartureCity, string> = { dhaka: 'Dhaka', chattogram: 'Chattogram', sylhet: 'Sylhet' };

const vibeMeta: Record<Vibe, { label: string; icon: typeof Mountain }> = {
  mountains: { label: 'Hills & peaks', icon: Mountain },
  sea: { label: 'Sea & islands', icon: Waves },
  water: { label: 'Lakes & falls', icon: Droplets },
  green: { label: 'Forest & tea', icon: Trees },
  heritage: { label: 'Heritage', icon: Landmark },
};

const sortLabels: Record<SortMode, string> = { best: 'Best fit', cheapest: 'Lowest price', shortest: 'Shortest', soonest: 'Next to leave' };

const levels: Level[] = ['Beginner', 'Moderate', 'Challenging'];
const budgetPresets = [5000, 8000, 12000, 20000];
const BUDGET_STEP = 500;
const VISIBLE = 6;

function toggle<T>(list: T[], item: T) {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

function Stepper({ label, value, display, onChange, min, max, icon }: { label: string; value: number; display: string; onChange: (v: number) => void; min: number; max: number; icon: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {icon}
        {label}
      </p>
      <div className="mt-1.5 flex items-center justify-between">
        <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} className="grid h-8 w-8 place-items-center rounded-full border border-slate-200 text-slate-600 transition hover:border-brand-300 hover:text-brand-600 active:scale-95 disabled:opacity-40">
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="text-base font-bold tabular-nums text-slate-900" aria-live="polite">
          {display}
        </span>
        <button type="button" aria-label={`More ${label.toLowerCase()}`} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} className="grid h-8 w-8 place-items-center rounded-full border border-slate-200 text-slate-600 transition hover:border-brand-300 hover:text-brand-600 active:scale-95 disabled:opacity-40">
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
        active ? 'border-brand-500 bg-brand-500 text-white shadow-sm shadow-brand-500/30' : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-600'
      }`}
    >
      {children}
    </button>
  );
}

export function TripFinder({ trips }: { trips: FinderTrip[] }) {
  const { t, formatPrice, formatNumber } = useLanguage();
  const reduceMotion = useReducedMotion();

  const priceCeiling = useMemo(() => {
    const top = Math.max(0, ...trips.map((tr) => tr.price + Math.max(0, ...Object.values(tr.departureFees).map((v) => v ?? 0))));
    return Math.max(BUDGET_STEP * 4, Math.ceil(top / BUDGET_STEP) * BUDGET_STEP);
  }, [trips]);
  const priceFloor = useMemo(() => Math.max(BUDGET_STEP, Math.floor(Math.min(...trips.map((tr) => tr.price), priceCeiling) / BUDGET_STEP) * BUDGET_STEP), [trips, priceCeiling]);
  const longestTrip = useMemo(() => Math.max(1, ...trips.map((tr) => tr.durationDays)), [trips]);

  const initial: FinderFilters = { from: 'dhaka', budget: null, maxDays: null, travellers: 2, vibes: [], levels: [] };
  const [filters, setFilters] = useState<FinderFilters>(initial);
  const [sort, setSort] = useState<SortMode>('best');
  const [showAll, setShowAll] = useState(false);

  const update = (patch: Partial<FinderFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setShowAll(false);
  };

  const matches = useMemo(() => sortMatches(matchTrips(trips, filters), sort, filters), [trips, filters, sort]);
  const visible = showAll ? matches : matches.slice(0, VISIBLE);
  const raiseTo = matches.length === 0 && filters.budget !== null ? budgetNeeded(trips, filters) : null;
  const citiesWithTrips = departureCities.filter((c) => trips.some((tr) => tr.departureFees[c] !== undefined));

  const daysValue = filters.maxDays ?? longestTrip;
  const budgetValue = filters.budget ?? priceCeiling;
  const isDirty = JSON.stringify(filters) !== JSON.stringify(initial);

  const shareOnWhatsApp = () => {
    const lines = [
      `Trip ideas from ${cityLabels[filters.from]} for ${filters.travellers} ${filters.travellers === 1 ? 'person' : 'people'}${filters.budget ? `, up to ${formatPrice(filters.budget)} each` : ''}:`,
      ...matches.slice(0, 3).map((m) => `• ${m.title} (${m.durationDays}D/${m.durationNights}N), ${formatPrice(m.perPerson)} per person`),
    ];
    lines.push('', `${window.location.origin}/#trip-finder`);
    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener,noreferrer');
  };

  const rowMotion = reduceMotion
    ? {}
    : { layout: true, initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, scale: 0.97 }, transition: { duration: 0.25 } };

  return (
    <section id="trip-finder" className="relative scroll-mt-28 overflow-hidden bg-gradient-to-b from-white via-paper to-white py-20 sm:py-24">
      <div className="pointer-events-none absolute -left-24 top-10 h-80 w-80 rounded-full bg-brand-100/50 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-accent-400/10 blur-3xl" />

      <div className="container relative">
        <div className="max-w-2xl">
          <SectionBadge>{t('tripFinder.badge', 'Trip finder')}</SectionBadge>
          <h2 className="section-title mt-4">
            {t('tripFinder.title', 'Tell us your budget,')} <span className="accent">{t('tripFinder.titleAccent', "we'll find the trip")}</span>
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
            {t('tripFinder.description', 'Pick where you leave from, how much you want to spend and how many days you have. The list updates as you go, with the full cost for your group.')}
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:items-start">
          {/* ---------- filters ---------- */}
          <div className="glass-panel space-y-6 p-5 sm:p-6 lg:sticky lg:top-28">
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <MapPin className="h-3.5 w-3.5" />
                {t('tripFinder.from', 'Leaving from')}
              </p>
              <div className="grid gap-1 rounded-2xl bg-slate-100 p-1" style={{ gridTemplateColumns: `repeat(${citiesWithTrips.length}, minmax(0, 1fr))` }}>
                {citiesWithTrips.map((city) => (
                  <button
                    key={city}
                    type="button"
                    aria-pressed={filters.from === city}
                    onClick={() => update({ from: city })}
                    className={`rounded-xl px-2 py-2 text-xs font-bold transition sm:text-sm ${filters.from === city ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    {t(`tripFinder.city.${city}`, cityLabels[city])}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between">
                <label htmlFor="trip-budget" className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <Wallet className="h-3.5 w-3.5" />
                  {t('tripFinder.budget', 'Budget per person')}
                </label>
                <button type="button" onClick={() => update({ budget: null })} className={`text-xs font-semibold ${filters.budget === null ? 'text-brand-600' : 'text-slate-400 hover:text-brand-600'}`}>
                  {t('tripFinder.any', 'Any')}
                </button>
              </div>
              <p className="mt-1 font-display text-3xl font-extrabold tabular-nums text-slate-900">
                {filters.budget === null ? t('tripFinder.noLimit', 'No limit') : formatPrice(budgetValue)}
              </p>
              <input
                id="trip-budget"
                type="range"
                min={priceFloor}
                max={priceCeiling}
                step={BUDGET_STEP}
                value={budgetValue}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  update({ budget: v >= priceCeiling ? null : v });
                }}
                className="mt-3 w-full accent-brand-500"
              />
              <div className="mt-3 flex flex-wrap gap-1.5">
                {budgetPresets
                  .filter((p) => p > priceFloor && p < priceCeiling)
                  .map((p) => (
                    <Chip key={p} active={filters.budget === p} onClick={() => update({ budget: p })}>
                      {formatPrice(p)}
                    </Chip>
                  ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Stepper
                label={t('tripFinder.days', 'Days')}
                icon={<CalendarDays className="h-3.5 w-3.5" />}
                value={daysValue}
                display={filters.maxDays === null ? t('tripFinder.anyDays', 'Any') : t('tripFinder.upTo', 'Up to {n}', { n: daysValue })}
                min={1}
                max={longestTrip}
                onChange={(v) => update({ maxDays: v >= longestTrip ? null : v })}
              />
              <Stepper
                label={t('tripFinder.travellers', 'Travellers')}
                icon={<Users className="h-3.5 w-3.5" />}
                value={filters.travellers}
                display={formatNumber(filters.travellers)}
                min={1}
                max={20}
                onChange={(v) => update({ travellers: v })}
              />
            </div>

            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">{t('tripFinder.vibe', "What's the mood?")}</p>
              <div className="flex flex-wrap gap-1.5">
                {vibes.map((v) => {
                  const Icon = vibeMeta[v].icon;
                  return (
                    <Chip key={v} active={filters.vibes.includes(v)} onClick={() => update({ vibes: toggle(filters.vibes, v) })}>
                      <Icon className="h-3.5 w-3.5" />
                      {t(`tripFinder.vibes.${v}`, vibeMeta[v].label)}
                    </Chip>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">{t('tripFinder.level', 'Fitness level')}</p>
              <div className="flex flex-wrap gap-1.5">
                {levels.map((l) => (
                  <Chip key={l} active={filters.levels.includes(l)} onClick={() => update({ levels: toggle(filters.levels, l) })}>
                    {t(`tripFinder.levels.${l}`, l)}
                  </Chip>
                ))}
              </div>
            </div>

            {isDirty && (
              <button type="button" onClick={() => { setFilters(initial); setShowAll(false); }} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-brand-600">
                <RotateCcw className="h-3.5 w-3.5" />
                {t('tripFinder.reset', 'Clear all filters')}
              </button>
            )}
          </div>

          {/* ---------- results ---------- */}
          <div className="min-w-0">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-display text-xl font-extrabold text-slate-900" aria-live="polite">
                {matches.length === 1
                  ? t('tripFinder.countOne', '1 trip fits')
                  : t('tripFinder.count', '{n} trips fit', { n: matches.length })}
                <span className="ml-2 text-sm font-semibold text-slate-500">
                  {t('tripFinder.fromCity', 'from {city}', { city: t(`tripFinder.city.${filters.from}`, cityLabels[filters.from]) })}
                </span>
              </p>
              <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 sm:pb-0">
                {sortModes.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={sort === m}
                    onClick={() => setSort(m)}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition ${sort === m ? 'bg-slate-900 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:text-slate-900'}`}
                  >
                    {t(`tripFinder.sort.${m}`, sortLabels[m])}
                  </button>
                ))}
              </div>
            </div>

            <motion.ul className="mt-5 space-y-3" layout={!reduceMotion}>
              <AnimatePresence initial={false} mode="popLayout">
                {visible.map((m) => {
                  const saved = m.originalPrice - m.price;
                  const extra = m.perPerson - m.price;
                  return (
                    <motion.li key={m.slug} {...rowMotion}>
                      <Link href={`/packages/${m.slug}`} className="card group flex gap-3 p-3 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card sm:gap-4 sm:p-4">
                        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl sm:h-28 sm:w-36">
                          <SmartImage src={m.image} scene={m.scene} seed={m.slug} alt={m.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
                          <span className="absolute left-1.5 top-1.5 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-slate-700 backdrop-blur">
                            {formatNumber(m.durationDays)}D / {formatNumber(m.durationNights)}N
                          </span>
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <h3 className="truncate text-base font-bold text-slate-900 group-hover:text-brand-700 sm:text-lg">{m.title}</h3>
                            <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                              <MapPin className="h-3 w-3 shrink-0" />
                              <span className="truncate">{m.region}</span>
                            </p>
                            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">{t(`tripFinder.levels.${m.level}`, m.level)}</span>
                              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-brand-700">{t(`tripFinder.vibes.${m.vibe}`, vibeMeta[m.vibe].label)}</span>
                              {m.nextDeparture ? (
                                <span className={`rounded-full px-2 py-0.5 ${m.nextDeparture.seatsLeft <= 5 ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-700'}`}>
                                  {formatDate(m.nextDeparture.startDate)}
                                  {m.nextDeparture.seatsLeft <= 5 && ` · ${t('tripFinder.seatsLeft', '{n} seats left', { n: m.nextDeparture.seatsLeft })}`}
                                </span>
                              ) : (
                                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-700">{t('tripFinder.onRequest', 'Dates on request')}</span>
                              )}
                            </div>
                          </div>
                          <div className="shrink-0 sm:text-right">
                            <p className="font-display text-lg font-extrabold tabular-nums text-slate-900 sm:text-xl">
                              {formatPrice(m.perPerson)}
                              <span className="ml-1 text-[11px] font-semibold text-slate-500">{t('tripFinder.perPerson', '/person')}</span>
                            </p>
                            {saved > 0 && <p className="text-[11px] text-slate-400 line-through tabular-nums">{formatPrice(m.originalPrice + extra)}</p>}
                            {filters.travellers > 1 && (
                              <p className="text-xs font-semibold text-brand-700 tabular-nums">
                                {t('tripFinder.total', '{total} for {n}', { total: formatPrice(m.total), n: filters.travellers })}
                              </p>
                            )}
                          </div>
                        </div>
                      </Link>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </motion.ul>

            {matches.length === 0 && (
              <div className="card mt-5 flex flex-col items-center gap-3 p-8 text-center">
                <p className="font-display text-lg font-bold text-slate-900">{t('tripFinder.emptyTitle', 'Nothing fits just yet')}</p>
                <p className="max-w-sm text-sm text-slate-500">{t('tripFinder.emptyBody', 'Try a bigger budget, a few more days or another mood. Or ask us for a custom plan.')}</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {raiseTo !== null && (
                    <button type="button" className="btn-primary" onClick={() => update({ budget: Math.ceil(raiseTo / BUDGET_STEP) * BUDGET_STEP })}>
                      {t('tripFinder.raiseBudget', 'Raise budget to {price}', { price: formatPrice(Math.ceil(raiseTo / BUDGET_STEP) * BUDGET_STEP) })}
                    </button>
                  )}
                  <Link href="/contact" className="btn-ghost">
                    {t('tripFinder.custom', 'Ask for a custom tour')}
                  </Link>
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {matches.length > VISIBLE ? (
                <button type="button" onClick={() => setShowAll((s) => !s)} className="btn-ghost">
                  {showAll ? t('tripFinder.showLess', 'Show fewer') : t('tripFinder.showAll', 'Show all {n} trips', { n: matches.length })}
                </button>
              ) : (
                <Link href="/packages" className="btn-ghost">
                  {t('tripFinder.browseAll', 'Browse every package')}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
              {matches.length > 0 && (
                <button type="button" onClick={shareOnWhatsApp} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-500/25 transition hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98]">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.86 9.86 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91A9.85 9.85 0 0 0 12.04 2Zm5.8 14.08c-.24.68-1.42 1.3-1.95 1.35-.5.05-.97.23-3.27-.68-2.77-1.09-4.52-3.93-4.66-4.11-.13-.18-1.11-1.48-1.11-2.83 0-1.34.71-2 .96-2.28.25-.27.54-.34.72-.34l.52.01c.17.01.39-.06.61.47.23.54.77 1.88.84 2.02.07.13.11.29.02.47-.09.18-.13.29-.27.45-.13.16-.28.35-.4.47-.13.13-.27.28-.12.55.16.27.7 1.15 1.5 1.86 1.03.92 1.9 1.2 2.17 1.34.27.13.43.11.59-.07.16-.18.68-.79.86-1.06.18-.27.36-.23.61-.14.25.09 1.58.75 1.85.88.27.14.45.2.52.32.07.11.07.66-.17 1.33Z" />
                  </svg>
                  {t('tripFinder.share', 'Share these picks on WhatsApp')}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
