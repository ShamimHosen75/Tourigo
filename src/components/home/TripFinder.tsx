'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Compass, Sparkles, Users } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { cityInfo, departureCities, type DepartureCity, type FinderTrip, type LonLat } from '@/lib/tripFinder';
import { Globe } from './tripPlanner/Globe';
import { WhatsAppIcon } from './tripPlanner/WhatsAppIcon';
import type { PlannerStart } from './tripPlanner/PlannerApp';

// The planner (and its detailed map data) only loads once someone asks for trips.
const PlannerApp = dynamic(() => import('./tripPlanner/PlannerApp').then((m) => m.PlannerApp), { ssr: false });

function parseNumber(v: string) {
  const n = Number(v.replace(/[^\d]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Home page trip planner. A dark band under the hero: a short form (from,
 * budget, days) next to a globe. "Find my trips" opens the full planner.
 */
export function TripFinder({ trips }: { trips: FinderTrip[] }) {
  const { t } = useLanguage();
  const cities = useMemo(() => departureCities.filter((c) => trips.some((tr) => tr.departureFees[c] !== undefined)), [trips]);

  const [from, setFrom] = useState<DepartureCity>(cities[0] ?? 'dhaka');
  const [budget, setBudget] = useState('8000');
  const [days, setDays] = useState('3');
  const [planner, setPlanner] = useState<PlannerStart | null>(null);

  // Shared links (?from=…&budget=…&days=…#trip-planner) open the planner straight away.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (window.location.hash !== '#trip-planner' && !q.has('from')) return;
    const f = q.get('from') as DepartureCity | null;
    const start: PlannerStart = {
      from: f && cities.includes(f) ? f : from,
      budget: q.get('budget') ? parseNumber(q.get('budget')!) : null,
      days: q.get('days') ? parseNumber(q.get('days')!) : null,
    };
    if (start.budget) setBudget(String(start.budget));
    if (start.days) setDays(String(start.days));
    setFrom(start.from);
    setPlanner(start);
    // run once on load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const destinations = useMemo(() => trips.filter((tr) => tr.departureFees[from] !== undefined && tr.coords).map((tr) => tr.coords as LonLat), [trips, from]);

  const open = () => setPlanner({ from, budget: parseNumber(budget), days: parseNumber(days) });

  const shareLanding = () => {
    const b = parseNumber(budget);
    const d = parseNumber(days);
    const url = `${window.location.origin}/?from=${from}${b ? `&budget=${b}` : ''}${d ? `&days=${d}` : ''}#trip-planner`;
    const text = `Let's plan a trip from ${cityInfo[from].label}${b ? `, ৳${b.toLocaleString('en-IN')} each` : ''}${d ? `, ${d} days` : ''}. Pick one with me: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <section id="trip-planner" className="relative scroll-mt-24 overflow-hidden bg-slate-950 py-16 text-white sm:py-20">
      <div className="pointer-events-none absolute -left-40 top-0 h-[28rem] w-[28rem] rounded-full bg-accent-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-40 bottom-0 h-[30rem] w-[30rem] rounded-full bg-brand-500/10 blur-3xl" />

      <div className="container relative grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="max-w-xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-500/40 bg-accent-500/10 px-3 py-1 text-xs font-bold text-accent-400">
            <Sparkles className="h-3.5 w-3.5" />
            {t('tripPlanner.badge', 'Tourigo Trip Planner · Your budget, your trip')}
          </span>
          <h2 className="mt-5 font-display text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-6xl">
            {t('tripPlanner.title', 'Where will you')}
            <br />
            <span className="bg-gradient-to-r from-accent-400 to-orange-500 bg-clip-text text-transparent">{t('tripPlanner.titleAccent', 'wander next?')}</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-300">
            {t('tripPlanner.description', 'Tell us your budget, days and mood. See matching trips on the map, the full cost for your group and a day-by-day plan in seconds.')}
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              open();
            }}
            className="mt-6 grid grid-cols-[1.1fr_1.2fr_0.7fr] divide-x divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur"
          >
            <label className="block px-4 py-3">
              <span className="block text-[11px] font-semibold text-slate-400">{t('tripPlanner.from', 'From')}</span>
              <select value={from} onChange={(e) => setFrom(e.target.value as DepartureCity)} className="mt-0.5 w-full cursor-pointer appearance-none bg-transparent text-base font-bold text-white outline-none [&>option]:text-slate-900">
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {cityInfo[c].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block px-4 py-3">
              <span className="block text-[11px] font-semibold text-slate-400">{t('tripPlanner.budget', 'Budget / person')}</span>
              <span className="mt-0.5 flex items-baseline text-base font-bold">
                ৳
                <input inputMode="numeric" value={budget ? Number(budget).toLocaleString('en-IN') : ''} onChange={(e) => setBudget(e.target.value.replace(/[^\d]/g, ''))} placeholder="Any" className="w-full min-w-0 bg-transparent pl-0.5 font-bold text-white outline-none placeholder:text-slate-500" aria-label="Budget per person in taka" />
              </span>
            </label>
            <label className="block px-4 py-3">
              <span className="block text-[11px] font-semibold text-slate-400">{t('tripPlanner.days', 'Days')}</span>
              <input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/[^\d]/g, '').slice(0, 2))} placeholder="Any" className="mt-0.5 w-full bg-transparent text-base font-bold text-white outline-none placeholder:text-slate-500" aria-label="Number of days" />
            </label>
            <button type="submit" className="sr-only">
              Find my trips
            </button>
          </form>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={open} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-accent-400 to-orange-500 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-orange-500/25 transition hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98]">
              {t('tripPlanner.find', 'Find my trips')} <Sparkles className="h-4 w-4" />
            </button>
            <button type="button" onClick={shareLanding} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-5 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/20 transition hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98]">
              <WhatsAppIcon /> {t('tripPlanner.share', 'Plan it with friends')}
            </button>
            <Link href="/packages" className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-3 text-sm font-bold text-white transition hover:border-white/25">
              <Compass className="h-4 w-4 text-brand-300" /> {t('tripPlanner.browse', 'Browse all trips')}
            </Link>
            <Link href="/contact" className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-3 text-sm font-bold text-white transition hover:border-white/25">
              <Users className="h-4 w-4 text-accent-400" /> {t('tripPlanner.group', 'Group or custom tour')}
            </Link>
          </div>
          <p className="mt-4 text-xs text-slate-500">
            {t('tripPlanner.note', 'Prices in taka, per person, pickup included. Booking is a request: no payment until we call you.')}
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-[560px]">
          <Globe origin={cityInfo[from].coords} destinations={destinations} />
        </div>
      </div>

      <AnimatePresence>{planner && <PlannerApp key="planner" trips={trips} start={planner} onClose={() => setPlanner(null)} />}</AnimatePresence>
    </section>
  );
}
