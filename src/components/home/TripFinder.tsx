'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Compass, List, MessagesSquare, SlidersHorizontal, Sparkles, Users } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { siteConfig } from '@/config/site';
import { budgetHint, cityInfo, departureCities, matchTrips, monthNames, sortMatches, type DepartureCity, type FinderFilters, type FinderTrip, type SortMode } from '@/lib/tripFinder';
import { FiltersPanel, TripDetail, TripList, type Fmt } from './tripPlanner/PlannerPanels';
import { WhatsAppIcon } from './tripPlanner/WhatsAppIcon';
import type { PanelInsets } from './tripPlanner/TripMap';

// MapLibre only runs in the browser and is fairly large, so it loads after the page.
const TripMap = dynamic(() => import('./tripPlanner/TripMap').then((m) => m.TripMap), { ssr: false });

const DESKTOP_LEFT = 300;
const DESKTOP_RIGHT = 400;

function parseNumber(v: string | null) {
  if (!v) return null;
  const n = Number(v.replace(/[^\d]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function shortTaka(n: number) {
  if (n >= 100000) return `৳${+(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `৳${+(n / 1000).toFixed(1)}k`;
  return `৳${n}`;
}

function useIsDesktop() {
  const [desktop, setDesktop] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const on = () => setDesktop(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return desktop;
}

/**
 * The home page hero: a trip planner on a live map. It opens as a globe with
 * a short form (from, budget, days). "Find my trips" turns the same map into a
 * full-screen planner with filters, every matching trip on the map, and a
 * day-by-day plan with the full cost for the group.
 */
export function TripFinder({ trips }: { trips: FinderTrip[] }) {
  const { t, formatPrice } = useLanguage();
  const reduce = useReducedMotion();
  const desktop = useIsDesktop();
  const cities = useMemo(() => departureCities.filter((c) => trips.some((tr) => tr.departureFees[c] !== undefined)), [trips]);
  const longestTrip = useMemo(() => Math.max(1, ...trips.map((tr) => tr.durationDays)), [trips]);

  const monthsAhead = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 12 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() + 1 + i, 1);
      return { month: d.getMonth() + 1, label: `${monthNames[d.getMonth()]} ${d.getFullYear()}${i === 0 ? ' (next month)' : ''}` };
    });
  }, []);

  const defaults = useCallback(
    (from: DepartureCity, budget: number | null, days: number | null): FinderFilters => ({
      from,
      budgetMode: 'person',
      budget,
      maxDays: days !== null && days < longestTrip ? Math.max(1, days) : null,
      travellers: 2,
      month: monthsAhead[0]!.month,
      group: 'couple',
      vibes: [],
      where: 'both',
      maxHours: null,
      hideOffSeason: false,
      stretchBudget: false,
      kidFriendly: false,
      easyGoing: false,
      datedOnly: false,
    }),
    [longestTrip, monthsAhead],
  );

  // landing form
  const [from, setFrom] = useState<DepartureCity>(cities[0] ?? 'dhaka');
  const [budget, setBudget] = useState('8000');
  const [days, setDays] = useState('3');

  // planner
  const [mode, setMode] = useState<'globe' | 'plan'>('globe');
  const [f, setF] = useState<FinderFilters>(() => defaults(cities[0] ?? 'dhaka', 8000, 3));
  const [sort, setSort] = useState<SortMode>('best');
  const [hovered, setHovered] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'trips' | 'filters'>('trips');

  const update = (patch: Partial<FinderFilters>) => setF((x) => ({ ...x, ...patch }));
  const fmt: Fmt = useMemo(() => ({ price: formatPrice, short: shortTaka }), [formatPrice]);

  const open = useCallback(
    (start?: { from: DepartureCity; budget: number | null; days: number | null }) => {
      const s = start ?? { from, budget: parseNumber(budget), days: parseNumber(days) };
      setF(defaults(s.from, s.budget, s.days));
      setSelectedId(null);
      setMobileTab('trips');
      setMode('plan');
    },
    [from, budget, days, defaults],
  );

  // Shared links (?from=…&budget=…&days=…#trip-planner) open the planner straight away.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (window.location.hash !== '#trip-planner' && !q.has('from')) return;
    const qf = q.get('from') as DepartureCity | null;
    const s = { from: qf && cities.includes(qf) ? qf : (cities[0] ?? 'dhaka'), budget: parseNumber(q.get('budget')), days: parseNumber(q.get('days')) };
    setFrom(s.from);
    if (s.budget) setBudget(String(s.budget));
    if (s.days) setDays(String(s.days));
    open(s);
    // run once on load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // full-screen planner: lock page scroll, Escape steps back
  useEffect(() => {
    if (mode !== 'plan') return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setSelectedId((sel) => {
        if (sel === null) setMode('globe');
        return null;
      });
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [mode]);

  const matches = useMemo(() => sortMatches(matchTrips(trips, f), sort), [trips, f, sort]);
  const selected = matches.find((m) => m.slug === selectedId) ?? null;
  const hint = matches.length === 0 && f.budget !== null ? budgetHint(trips, f) : null;
  useEffect(() => {
    if (selectedId && !selected) setSelectedId(null);
  }, [selectedId, selected]);

  const origin = cityInfo[mode === 'plan' ? f.from : from];
  const pins = useMemo(
    () => (mode === 'plan' ? matches.filter((m) => m.coords).map((m) => ({ id: m.slug, label: m.title.split(/[&(,]/)[0]!.trim(), price: shortTaka(m.perPerson), coords: m.coords! })) : []),
    [mode, matches],
  );

  const [vh, setVh] = useState(800);
  useEffect(() => {
    const on = () => setVh(window.innerHeight);
    on();
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  const insets: PanelInsets = useMemo(
    () => (mode !== 'plan' ? { left: 0, right: 0, top: 0, bottom: 0 } : desktop ? { left: DESKTOP_LEFT, right: DESKTOP_RIGHT, top: 0, bottom: 0 } : { left: 0, right: 0, top: 56, bottom: Math.round(vh * 0.58) }),
    [mode, desktop, vh],
  );

  const shareList = () => {
    const url = `${window.location.origin}/?from=${f.from}${f.budget ? `&budget=${f.budgetMode === 'group' ? Math.round(f.budget / f.travellers) : f.budget}` : ''}${f.maxDays ? `&days=${f.maxDays}` : ''}#trip-planner`;
    const lines = matches.length
      ? [`Trip ideas from ${cityInfo[f.from].label} (${siteConfig.name}):`, ...matches.slice(0, 5).map((m) => `• ${m.title}, ${m.durationDays}D, ${formatPrice(m.perPerson)}/person`), '', url]
      : [`Help me pick a trip from ${cityInfo[f.from].label}: ${url}`];
    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener,noreferrer');
  };
  const shareTrip = () => {
    if (!selected) return;
    const lines = [
      `${selected.title} (${selected.durationDays}D/${selected.durationNights}N) from ${cityInfo[f.from].label}`,
      `${formatPrice(selected.perPerson)} per person · ${formatPrice(selected.total)} for ${f.travellers}`,
      ...selected.itinerary.map((d) => `Day ${d.day}: ${d.title}`),
      '',
      `${window.location.origin}/packages/${selected.slug}`,
    ];
    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener,noreferrer');
  };
  const shareLanding = () => {
    const b = parseNumber(budget);
    const d = parseNumber(days);
    const url = `${window.location.origin}/?from=${from}${b ? `&budget=${b}` : ''}${d ? `&days=${d}` : ''}#trip-planner`;
    const text = `Let's plan a trip from ${cityInfo[from].label}${b ? `, ৳${b.toLocaleString('en-IN')} each` : ''}${d ? `, ${d} days` : ''}. Pick one with me: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const panelAnim = (side: 'left' | 'right' | 'bottom') =>
    reduce ? {} : { initial: { opacity: 0, x: side === 'left' ? -24 : side === 'right' ? 24 : 0, y: side === 'bottom' ? 40 : 0 }, animate: { opacity: 1, x: 0, y: 0 }, exit: { opacity: 0 }, transition: { duration: 0.35, delay: 0.25 } };

  const filters = <FiltersPanel f={f} update={update} cities={cities} longestTrip={longestTrip} monthsAhead={monthsAhead} fmt={fmt} onReset={() => setF(defaults(f.from, null, null))} />;
  const results = selected ? (
    <TripDetail trip={selected} f={f} fmt={fmt} setTravellers={(n) => update({ travellers: n, group: null })} onBack={() => setSelectedId(null)} onShare={shareTrip} />
  ) : (
    <TripList
      matches={matches}
      f={f}
      sort={sort}
      setSort={setSort}
      fmt={fmt}
      hovered={hovered}
      setHovered={setHovered}
      onSelect={setSelectedId}
      onShare={shareList}
      onSurprise={() => matches.length && setSelectedId(matches[Math.floor(Math.random() * matches.length)]!.slug)}
      hint={hint}
      onRaiseBudget={(v) => update({ budget: v })}
    />
  );

  return (
    // The outer box keeps the hero's place in the page while the planner goes full screen.
    <div id="trip-planner" className="relative h-[calc(100svh-var(--header-h,104px))] min-h-[640px] bg-[#07070a]">
    <section aria-label="Trip planner" className={`${mode === 'plan' ? 'fixed inset-0 z-[60]' : 'absolute inset-0'} overflow-hidden bg-[#07070a] text-white`}>
      <TripMap mode={mode} origin={origin.coords} originLabel={origin.label} pins={pins} activeId={hovered} selectedId={selectedId} insets={insets} onHover={setHovered} onSelect={setSelectedId} />

      <AnimatePresence mode="wait">
        {mode === 'globe' ? (
          <motion.div key="landing" {...(reduce ? {} : { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0, x: -30 }, transition: { duration: 0.3 } })} className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-r from-[#07070a] via-[#07070a]/80 to-transparent max-lg:bg-gradient-to-b max-lg:via-[#07070a]/70">
            <div className="container flex h-full items-center">
              <div className="pointer-events-auto w-full max-w-[560px] py-8">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-500/40 bg-orange-500/10 px-3 py-1 text-xs font-bold text-orange-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  {t('tripPlanner.badge', `${siteConfig.name} Trip Planner · Your budget, your trip`)}
                </span>
                <h1 className="mt-4 font-display text-[2.8rem] font-extrabold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
                  {t('tripPlanner.title', 'Where will you')}
                  <br />
                  <span className="bg-gradient-to-r from-amber-400 to-orange-500 bg-clip-text text-transparent">{t('tripPlanner.titleAccent', 'wander next?')}</span>
                </h1>
                <p className="mt-4 max-w-md text-base leading-relaxed text-zinc-300">
                  {t('tripPlanner.description', 'Set your budget, days and mood. Get trips on the map, the full cost for your group and a day-by-day plan in seconds.')}
                </p>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    open();
                  }}
                  className="mt-6 grid grid-cols-[1.1fr_1.2fr_0.7fr] divide-x divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/70 backdrop-blur"
                >
                  <label className="block px-4 py-3">
                    <span className="block text-[11px] text-zinc-400">{t('tripPlanner.from', 'From')}</span>
                    <select value={from} onChange={(e) => setFrom(e.target.value as DepartureCity)} className="mt-0.5 w-full cursor-pointer appearance-none bg-transparent text-base font-bold outline-none [&>option]:bg-zinc-900">
                      {cities.map((c) => (
                        <option key={c} value={c}>
                          {cityInfo[c].label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block px-4 py-3">
                    <span className="block text-[11px] text-zinc-400">{t('tripPlanner.budget', 'Budget / person')}</span>
                    <span className="mt-0.5 flex items-baseline text-base font-bold">
                      ৳
                      <input inputMode="numeric" value={budget ? Number(budget).toLocaleString('en-IN') : ''} onChange={(e) => setBudget(e.target.value.replace(/[^\d]/g, '').slice(0, 7))} placeholder="Any" aria-label="Budget per person in taka" className="w-full min-w-0 bg-transparent pl-0.5 font-bold outline-none placeholder:text-zinc-600" />
                    </span>
                  </label>
                  <label className="block px-4 py-3">
                    <span className="block text-[11px] text-zinc-400">{t('tripPlanner.days', 'Days')}</span>
                    <input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/[^\d]/g, '').slice(0, 2))} placeholder="Any" aria-label="Number of days" className="mt-0.5 w-full bg-transparent text-base font-bold outline-none placeholder:text-zinc-600" />
                  </label>
                  <button type="submit" className="sr-only">
                    Find my trips
                  </button>
                </form>

                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <button type="button" onClick={() => open()} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-3.5 text-sm font-extrabold text-zinc-950 shadow-lg shadow-orange-500/25 transition hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98]">
                    {t('tripPlanner.find', 'Find my trips')} <Sparkles className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={shareLanding} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-4 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/20 transition hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98]">
                    <WhatsAppIcon /> {t('tripPlanner.share', 'Share on WhatsApp')}
                  </button>
                  <Link href="/packages" className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-zinc-900/70 px-3 py-3 text-sm font-bold transition hover:border-white/25">
                    <Compass className="h-4 w-4 text-sky-300" /> {t('tripPlanner.browse', 'Browse all trips')}
                  </Link>
                  <Link href="/tour-guide" className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-zinc-900/70 px-3 py-3 text-sm font-bold transition hover:border-white/25">
                    <MessagesSquare className="h-4 w-4 text-orange-300" /> {t('tripPlanner.ideas', 'Explore trip ideas')}
                  </Link>
                  <Link href="/contact" className="col-span-2 inline-flex items-center justify-center gap-2 rounded-2xl border border-orange-500/40 bg-orange-500/10 px-3 py-3 text-sm font-bold text-orange-300 transition hover:bg-orange-500/20">
                    <Users className="h-4 w-4" /> {t('tripPlanner.quote', 'Get a free quote for a group or custom tour')}
                  </Link>
                </div>
                <p className="mt-4 text-[11px] text-zinc-500">
                  <Link href="/packages" className="hover:text-zinc-300">
                    All packages
                  </Link>{' '}
                  ·{' '}
                  <Link href="/tour-guide" className="hover:text-zinc-300">
                    Tour guides
                  </Link>{' '}
                  ·{' '}
                  <Link href="/privacy-policy" className="hover:text-zinc-300">
                    Privacy
                  </Link>{' '}
                  ·{' '}
                  <Link href="/terms" className="hover:text-zinc-300">
                    Terms
                  </Link>
                </p>
              </div>
            </div>
          </motion.div>
        ) : desktop ? (
          <motion.div key="desktop" className="pointer-events-none absolute inset-0 z-10">
            <motion.aside {...panelAnim('left')} className="pointer-events-auto absolute inset-y-0 left-0 overflow-y-auto border-r border-white/5 bg-[#0b0b0f]/95 p-4 backdrop-blur" style={{ width: DESKTOP_LEFT }}>
              <button type="button" onClick={() => setMode('globe')} className="mb-3 inline-flex items-center gap-1.5 text-[11px] font-bold text-zinc-400 hover:text-white">
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="font-script text-lg leading-none">
                  <span className="text-sky-400">{siteConfig.logoText[0]}</span>
                  <span className="text-orange-400">{siteConfig.logoText[1]}</span>
                </span>
              </button>
              {filters}
            </motion.aside>
            <motion.div {...panelAnim('right')} className="pointer-events-auto absolute inset-y-0 right-0 overflow-y-auto border-l border-white/5 bg-[#0b0b0f]/95 p-4 backdrop-blur" style={{ width: DESKTOP_RIGHT }}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={selected ? selected.slug : 'list'} {...(reduce ? {} : { initial: { opacity: 0, x: selected ? 16 : -16 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0 }, transition: { duration: 0.18 } })}>
                  {results}
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </motion.div>
        ) : (
          <motion.div key="mobile" className="pointer-events-none absolute inset-0 z-10">
            <div className="pointer-events-auto absolute inset-x-0 top-0 flex h-14 items-center justify-between bg-gradient-to-b from-[#07070a] to-transparent px-3">
              <button type="button" onClick={() => setMode('globe')} className="inline-flex items-center gap-1 rounded-lg bg-zinc-900/90 px-2.5 py-1.5 text-xs font-bold">
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
              <span className="rounded-lg bg-zinc-900/90 px-2.5 py-1.5 text-xs font-bold">
                {matches.length} trips · {cityInfo[f.from].label}
              </span>
            </div>
            <motion.div {...panelAnim('bottom')} className="pointer-events-auto absolute inset-x-0 bottom-0 flex flex-col rounded-t-3xl border-t border-white/10 bg-[#0b0b0f]/97 backdrop-blur" style={{ height: insets.bottom }}>
              <div className="flex shrink-0 gap-1 p-2">
                {(
                  [
                    ['trips', 'Trips', List],
                    ['filters', 'Filters', SlidersHorizontal],
                  ] as const
                ).map(([k, label, Icon]) => (
                  <button key={k} type="button" aria-pressed={mobileTab === k} onClick={() => setMobileTab(k)} className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold ${mobileTab === k ? 'bg-orange-500/15 text-orange-300' : 'text-zinc-400'}`}>
                    <Icon className="h-3.5 w-3.5" /> {label}
                  </button>
                ))}
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">{mobileTab === 'filters' ? filters : results}</div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
    </div>
  );
}
