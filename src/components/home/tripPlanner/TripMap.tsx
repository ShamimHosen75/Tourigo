'use client';

import { useEffect, useRef, useState } from 'react';
import type { Map as MlMap, Marker, GeoJSONSource, StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { geoInterpolate } from 'd3-geo';
import { feature } from 'topojson-client';
import type { FeatureCollection, Geometry } from 'geojson';
import { Minus, Plus } from 'lucide-react';
import type { LonLat } from '@/lib/tripFinder';

export type MapPin = { id: string; label: string; price: string; coords: LonLat };
export type PanelInsets = { left: number; right: number; top: number; bottom: number };

const BANGLADESH: LonLat = [90.3, 23.7];

const style: StyleSpecification = {
  version: 8,
  projection: { type: 'globe' },
  sky: { 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 4, 0.6, 6, 0] },
  sources: {},
  layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#0d1626' } }],
};

let countriesPromise: Promise<FeatureCollection<Geometry, { name: string }>> | null = null;
function loadCountries() {
  countriesPromise ??= import('world-atlas/countries-50m.json').then((mod) => {
    const topo = (mod as unknown as { default: unknown }).default ?? mod;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return feature(topo as any, (topo as any).objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>;
  });
  return countriesPromise;
}

function arc(a: LonLat, b: LonLat): LonLat[] {
  const f = geoInterpolate(a, b);
  return Array.from({ length: 33 }, (_, i) => f(i / 32) as LonLat);
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/**
 * One map for the whole planner. In "globe" mode it is a slowly turning
 * globe with Bangladesh glowing; in "plan" mode it flies down to the trips,
 * drawing a route and a name-and-price pin for each one.
 */
export function TripMap({
  mode,
  origin,
  originLabel,
  pins,
  activeId,
  selectedId,
  insets,
  onHover,
  onSelect,
}: {
  mode: 'globe' | 'plan';
  origin: LonLat;
  originLabel: string;
  pins: MapPin[];
  activeId: string | null;
  selectedId: string | null;
  insets: PanelInsets;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const markersRef = useRef(new Map<string, { marker: Marker; el: HTMLButtonElement }>());
  const originMarkerRef = useRef<{ marker: Marker; el: HTMLDivElement } | null>(null);
  const cbRef = useRef({ onHover, onSelect });
  cbRef.current = { onHover, onSelect };
  const [ready, setReady] = useState(false);
  const [sizeTick, setSizeTick] = useState(0);
  const spinRef = useRef(true);

  // create the map once
  useEffect(() => {
    let cancelled = false;
    let raf = 0;
    (async () => {
      const maplibregl = (await import('maplibre-gl')).default;
      if (cancelled || !containerRef.current) return;
      const map = new maplibregl.Map({
        container: containerRef.current,
        style,
        center: BANGLADESH,
        zoom: window.innerWidth < 768 ? 1.1 : 2,
        attributionControl: false,
        renderWorldCopies: false,
        dragRotate: false,
        pitchWithRotate: false,
        cooperativeGestures: false,
      });
      map.touchZoomRotate.disableRotation();
      map.scrollZoom.disable(); // the hero sits on a scrolling page; zoom with buttons or pinch
      mapRef.current = map;
      map.on('error', (e) => console.error('[map]', e.error?.message ?? e));

      map.on('load', async () => {
        const countries = await loadCountries();
        if (cancelled) return;
        const bd = { type: 'FeatureCollection' as const, features: countries.features.filter((f) => f.properties.name === 'Bangladesh') };
        map.addSource('countries', { type: 'geojson', data: countries });
        map.addSource('bd', { type: 'geojson', data: bd });
        map.addSource('routes', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addLayer({ id: 'land', type: 'fill', source: 'countries', paint: { 'fill-color': '#363b4a' } });
        map.addLayer({ id: 'borders', type: 'line', source: 'countries', paint: { 'line-color': '#5c6273', 'line-width': 0.6 } });
        map.addLayer({ id: 'bd-fill', type: 'fill', source: 'bd', paint: { 'fill-color': '#f59e0b', 'fill-opacity': 0.22 } });
        map.addLayer({ id: 'bd-glow', type: 'line', source: 'bd', paint: { 'line-color': '#f59e0b', 'line-width': 10, 'line-blur': 8, 'line-opacity': 0.7 } });
        map.addLayer({ id: 'bd-line', type: 'line', source: 'bd', paint: { 'line-color': '#fbbf24', 'line-width': 1.4 } });
        map.addLayer({
          id: 'routes',
          type: 'line',
          source: 'routes',
          layout: { 'line-cap': 'round' },
          paint: {
            'line-color': ['match', ['get', 'state'], 'on', '#f59e0b', '#22c55e'],
            'line-width': ['match', ['get', 'state'], 'on', 3, 1.4],
            'line-opacity': ['match', ['get', 'state'], 'dim', 0.18, 0.85],
          },
        });
        setReady(true);
      });

      // a slow spin while it is a globe and nobody is touching it
      const stop = () => (spinRef.current = false);
      map.on('mousedown', stop);
      map.on('touchstart', stop);
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let base: number | null = null;
      let t0 = 0;
      const spin = (now: number) => {
        if (spinRef.current && !reduce && !map.isMoving()) {
          // sway gently around the resting point instead of spinning away from Bangladesh
          if (base === null) {
            base = map.getCenter().lng;
            t0 = now;
          }
          const c = map.getCenter();
          map.setCenter([base + Math.sin((now - t0) / 7000) * 10, c.lat]);
        } else {
          base = null;
        }
        raf = requestAnimationFrame(spin);
      };
      raf = requestAnimationFrame(spin);
    })();
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      mapRef.current?.remove();
      mapRef.current = null;
      markersRef.current.clear();
      originMarkerRef.current = null;
    };
  }, []);

  // keep the map sized to its container (the hero grows into a full-screen planner)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let t = 0;
    const ro = new ResizeObserver(() => {
      mapRef.current?.resize();
      window.clearTimeout(t);
      t = window.setTimeout(() => setSizeTick((n) => n + 1), 120);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // camera
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reduce ? 0 : 1800;
    if (mode === 'globe') {
      spinRef.current = true;
      const small = map.getContainer().clientWidth < 1024;
      map.flyTo({ center: BANGLADESH, zoom: small ? 1.1 : 2, padding: small ? { left: 0, right: 0, top: map.getContainer().clientHeight * 0.55, bottom: 0 } : { left: map.getContainer().clientWidth * 0.45, right: 0, top: 0, bottom: 0 }, duration });
      return;
    }
    spinRef.current = false;
    const sel = pins.find((p) => p.id === selectedId);
    const pts = sel ? [origin, sel.coords] : [origin, ...pins.map((p) => p.coords)];
    const lons = pts.map((p) => p[0]);
    const lats = pts.map((p) => p[1]);
    const pad = { left: insets.left + 60, right: insets.right + 60, top: insets.top + 70, bottom: insets.bottom + 40 };
    const w = map.getContainer().clientWidth;
    const h = map.getContainer().clientHeight;
    if (pad.left + pad.right > w - 80 || pad.top + pad.bottom > h - 80) {
      pad.left = pad.right = 40;
      pad.top = insets.top + 50;
      pad.bottom = insets.bottom + 20;
    }
    // Work out the camera ourselves: fitBounds is unreliable on the globe projection.
    const [w0, s0, e0, n0] = [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)];
    const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
    const availW = Math.max(120, w - pad.left - pad.right);
    const availH = Math.max(120, h - pad.top - pad.bottom);
    const dLon = Math.max(0.6, e0 - w0);
    const dY = Math.max(0.01, (mercY(n0) - mercY(s0)) / (2 * Math.PI));
    const fitZoom = Math.min(Math.log2((availW * 360) / (512 * dLon)), Math.log2(availH / (512 * dY)));
    map.flyTo({
      center: [(w0 + e0) / 2, (s0 + n0) / 2],
      zoom: Math.max(2, Math.min(sel ? 8 : 7, fitZoom)),
      padding: pad,
      duration,
      essential: true,
    });
  }, [mode, ready, pins, selectedId, origin, insets, sizeTick]);

  // routes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const src = map.getSource('routes') as GeoJSONSource | undefined;
    const hi = selectedId ?? activeId;
    src?.setData({
      type: 'FeatureCollection',
      features:
        mode === 'plan'
          ? pins.map((p) => ({ type: 'Feature', properties: { state: hi === p.id ? 'on' : hi ? 'dim' : 'off' }, geometry: { type: 'LineString', coordinates: arc(origin, p.coords) } }))
          : [],
    });
  }, [ready, mode, pins, origin, activeId, selectedId]);

  // trip pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    let cancelled = false;
    import('maplibre-gl').then(({ default: maplibregl }) => {
      if (cancelled) return;
      const store = markersRef.current;
      const wanted = new Set(mode === 'plan' ? pins.map((p) => p.id) : []);
      for (const [id, m] of store) {
        if (!wanted.has(id)) {
          m.marker.remove();
          store.delete(id);
        }
      }
      if (mode !== 'plan') return;
      for (const p of pins) {
        let m = store.get(p.id);
        if (!m) {
          const el = document.createElement('button');
          el.type = 'button';
          el.className = 'tp-pin';
          el.addEventListener('mouseenter', () => cbRef.current.onHover(p.id));
          el.addEventListener('mouseleave', () => cbRef.current.onHover(null));
          el.addEventListener('click', (e) => {
            e.stopPropagation();
            cbRef.current.onSelect(p.id);
          });
          m = { el, marker: new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -4] }).setLngLat(p.coords).addTo(map) };
          store.set(p.id, m);
        }
        m.el.innerHTML = `${escapeHtml(p.label)} <span>· ${escapeHtml(p.price)}</span>`;
        m.marker.setLngLat(p.coords);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [ready, mode, pins]);

  // pin highlight
  useEffect(() => {
    const hi = selectedId ?? activeId;
    for (const [id, m] of markersRef.current) {
      m.el.dataset.state = hi === id ? 'on' : hi ? 'dim' : 'off';
      m.el.style.zIndex = hi === id ? '5' : '1';
    }
  }, [activeId, selectedId, pins, mode]);

  // departure city pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    import('maplibre-gl').then(({ default: maplibregl }) => {
      if (!originMarkerRef.current) {
        const el = document.createElement('div');
        el.className = 'tp-origin';
        originMarkerRef.current = { el, marker: new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(origin).addTo(map) };
      }
      originMarkerRef.current.el.innerHTML = `<i></i><b>${escapeHtml(originLabel)}</b>`;
      originMarkerRef.current.marker.setLngLat(origin);
    });
  }, [ready, origin, originLabel]);

  const zoom = (d: number) => {
    spinRef.current = false;
    mapRef.current?.zoomTo((mapRef.current?.getZoom() ?? 3) + d, { duration: 300 });
  };

  return (
    <div className="absolute inset-0">
      <div className="absolute inset-0">
        <div ref={containerRef} className="h-full w-full" aria-label="Map of Bangladesh trips" role="region" />
      </div>
      <div className={`absolute z-10 flex-col overflow-hidden rounded-xl border border-white/10 bg-zinc-900/90 backdrop-blur ${mode === 'globe' ? 'hidden lg:flex' : 'flex'}`} style={{ left: insets.left + 14, bottom: insets.bottom + 14 }}>
        <button type="button" aria-label="Zoom in" onClick={() => zoom(1)} className="grid h-9 w-9 place-items-center text-zinc-300 hover:bg-white/10">
          <Plus className="h-4 w-4" />
        </button>
        <button type="button" aria-label="Zoom out" onClick={() => zoom(-1)} className="grid h-9 w-9 place-items-center border-t border-white/10 text-zinc-300 hover:bg-white/10">
          <Minus className="h-4 w-4" />
        </button>
      </div>
      <p className="pointer-events-none absolute bottom-1 right-2 z-10 text-[9px] text-zinc-600">Borders: Natural Earth</p>
    </div>
  );
}
