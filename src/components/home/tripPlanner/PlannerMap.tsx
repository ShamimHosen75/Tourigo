'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { geoBounds, geoCentroid, geoMercator, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { Minus, Plus } from 'lucide-react';
import type { LonLat } from '@/lib/tripFinder';

type Country = Feature<Geometry, { name: string }>;

export type MapPin = { id: string; label: string; price: string; coords: LonLat };

const REGION: [LonLat, LonLat] = [
  [60, 2],
  [105, 40],
];
const LABELLED = new Set(['Bangladesh', 'India', 'Myanmar', 'Nepal', 'Bhutan', 'Pakistan', 'China', 'Sri Lanka']);

let countriesCache: Country[] | null = null;
async function loadCountries(): Promise<Country[]> {
  if (countriesCache) return countriesCache;
  const mod = await import('world-atlas/countries-50m.json');
  const topo = (mod as unknown as { default: unknown }).default ?? mod;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fc = feature(topo as any, (topo as any).objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>;
  // Keep only the countries around South Asia so every redraw stays cheap.
  countriesCache = fc.features.filter((f) => {
    const [[w, s], [e, n]] = geoBounds(f);
    return e >= REGION[0][0] && w <= REGION[1][0] && n >= REGION[0][1] && s <= REGION[1][1] && e - w < 180;
  });
  return countriesCache;
}

type Box = [number, number, number, number]; // west, south, east, north

function boxOf(points: LonLat[]): Box {
  const lons = points.map((p) => p[0]);
  const lats = points.map((p) => p[1]);
  let [w, e, s, n] = [Math.min(...lons), Math.max(...lons), Math.min(...lats), Math.max(...lats)];
  // never zoom in further than ~2.4° so a single trip still shows its surroundings
  const minSpan = 2.4;
  if (e - w < minSpan) [w, e] = [(w + e) / 2 - minSpan / 2, (w + e) / 2 + minSpan / 2];
  if (n - s < minSpan) [s, n] = [(s + n) / 2 - minSpan / 2, (s + n) / 2 + minSpan / 2];
  return [w, s, e, n];
}

function zoomBox([w, s, e, n]: Box, factor: number): Box {
  const cx = (w + e) / 2;
  const cy = (s + n) / 2;
  return [cx - ((e - w) / 2) * factor, cy - ((n - s) / 2) * factor, cx + ((e - w) / 2) * factor, cy + ((n - s) / 2) * factor];
}

/**
 * Flat map of the region: the departure city, a pin with name and price for
 * every matching trip, and a route line to each. Hovering a trip in the list
 * lights up its route; selecting one zooms the map onto that journey.
 */
export function PlannerMap({
  origin,
  originLabel,
  pins,
  activeId,
  selectedId,
  onHover,
  onSelect,
}: {
  origin: LonLat;
  originLabel: string;
  pins: MapPin[];
  activeId: string | null;
  selectedId: string | null;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [countries, setCountries] = useState<Country[]>([]);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    loadCountries().then(setCountries);
  }, []);

  useEffect(() => setZoom(1), [selectedId]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setSize({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const selected = pins.find((p) => p.id === selectedId) ?? null;
  const target = useMemo<Box>(() => {
    const pts = selected ? [origin, selected.coords] : [origin, ...pins.map((p) => p.coords)];
    return zoomBox(boxOf(pts), 1 / zoom);
  }, [origin, pins, selected, zoom]);

  // Ease the view box towards the target so filter changes glide instead of jump.
  const [box, setBox] = useState<Box>(target);
  const boxRef = useRef(box);
  useEffect(() => {
    const from = boxRef.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      boxRef.current = target;
      setBox(target);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 650);
      const e = 1 - Math.pow(1 - k, 3);
      const next = from.map((v, i) => v + (target[i]! - v) * e) as Box;
      boxRef.current = next;
      setBox(next);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  const pad = Math.min(90, Math.max(40, size.w * 0.08));
  const projection = useMemo(
    () =>
      geoMercator().fitExtent(
        [
          [pad, pad + 10],
          [Math.max(pad + 1, size.w - pad), Math.max(pad + 11, size.h - pad)],
        ],
        {
          type: 'MultiPoint',
          coordinates: [
            [box[0], box[1]],
            [box[2], box[3]],
          ],
        },
      ),
    [box, size, pad],
  );
  const path = useMemo(() => geoPath(projection), [projection]);
  const o = projection(origin) ?? [0, 0];

  const route = (to: LonLat) => {
    const d = projection(to) ?? [0, 0];
    const mx = (o[0] + d[0]) / 2;
    const my = (o[1] + d[1]) / 2;
    const dx = d[0] - o[0];
    const dy = d[1] - o[1];
    const bend = 0.18;
    return `M${o[0]},${o[1]} Q${mx - dy * bend},${my + dx * bend} ${d[0]},${d[1]}`;
  };

  const highlight = selectedId ?? activeId;

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden bg-[#dbeafe]">
      <svg width={size.w} height={size.h} className="absolute inset-0" role="img" aria-label={`Map of trips from ${originLabel}`}>
        <defs>
          <pattern id="tp-sea" width="14" height="14" patternUnits="userSpaceOnUse">
            <path d="M0 7h14" stroke="#c7dcf5" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width={size.w} height={size.h} fill="url(#tp-sea)" />
        {countries.map((c) => {
          const isBd = c.properties.name === 'Bangladesh';
          return <path key={String(c.id ?? c.properties.name)} d={path(c) ?? undefined} fill={isBd ? '#fff7e6' : '#f8fafc'} stroke={isBd ? '#f59e0b' : '#cbd5e1'} strokeWidth={isBd ? 1.4 : 0.7} />;
        })}
        {countries
          .filter((c) => LABELLED.has(c.properties.name))
          .map((c) => {
            const p = projection(geoCentroid(c));
            if (!p || p[0] < 0 || p[1] < 0 || p[0] > size.w || p[1] > size.h) return null;
            return (
              <text key={`l-${c.properties.name}`} x={p[0]} y={p[1]} textAnchor="middle" className="pointer-events-none select-none fill-slate-400 text-[11px] font-semibold uppercase tracking-[0.2em]">
                {c.properties.name}
              </text>
            );
          })}

        {pins.map((p) => {
          const on = highlight === p.id;
          const dim = highlight !== null && !on;
          return <path key={`r-${p.id}`} d={route(p.coords)} fill="none" stroke={on ? '#f59e0b' : '#10b981'} strokeWidth={on ? 2.6 : 1.3} strokeOpacity={dim ? 0.18 : 0.8} strokeDasharray={on ? undefined : '4 4'} />;
        })}
      </svg>

      {/* pins as HTML so they stay crisp and clickable */}
      {pins.map((p) => {
        const pt = projection(p.coords);
        if (!pt) return null;
        const on = highlight === p.id;
        const dim = highlight !== null && !on;
        return (
          <button
            key={p.id}
            type="button"
            onMouseEnter={() => onHover(p.id)}
            onMouseLeave={() => onHover(null)}
            onFocus={() => onHover(p.id)}
            onBlur={() => onHover(null)}
            onClick={() => onSelect(p.id)}
            style={{ left: pt[0], top: pt[1], zIndex: on ? 20 : 10 }}
            className={`absolute -translate-x-1/2 -translate-y-[calc(100%+6px)] whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold shadow-lg transition-[opacity,transform,background-color] duration-200 ${
              on ? 'scale-110 bg-accent-500 text-white' : 'bg-slate-900 text-white hover:bg-slate-700'
            } ${dim ? 'opacity-40' : 'opacity-100'}`}
          >
            {p.label} <span className={on ? 'text-white/90' : 'text-emerald-300'}>· {p.price}</span>
            <span className={`absolute left-1/2 top-full h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rotate-45 ${on ? 'bg-accent-500' : 'bg-slate-900'}`} />
          </button>
        );
      })}

      <div style={{ left: o[0], top: o[1] }} className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2">
        <span className="absolute inset-0 animate-ping rounded-full bg-accent-500/40 motion-reduce:animate-none" />
        <span className="relative block rounded-md bg-accent-500 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-white shadow-lg ring-2 ring-white">{originLabel}</span>
      </div>

      <div className="absolute bottom-3 left-3 z-30 flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-md">
        <button type="button" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(4, z * 1.5))} className="grid h-9 w-9 place-items-center text-slate-600 hover:bg-slate-50">
          <Plus className="h-4 w-4" />
        </button>
        <button type="button" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.5, z / 1.5))} className="grid h-9 w-9 place-items-center border-t border-slate-200 text-slate-600 hover:bg-slate-50">
          <Minus className="h-4 w-4" />
        </button>
      </div>
      {countries.length === 0 && <div className="absolute inset-0 grid place-items-center text-sm font-semibold text-slate-400">Loading map…</div>}
    </div>
  );
}
