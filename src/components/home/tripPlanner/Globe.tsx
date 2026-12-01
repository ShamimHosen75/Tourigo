'use client';

import { useEffect, useRef } from 'react';
import { geoCentroid, geoGraticule10, geoInterpolate, geoOrthographic, geoPath, type GeoPermissibleObjects } from 'd3-geo';
import { feature } from 'topojson-client';
import type { FeatureCollection, Geometry } from 'geojson';
import type { LonLat } from '@/lib/tripFinder';

type Countries = FeatureCollection<Geometry, { name: string }>;

const BANGLADESH_ID = '050';
const HOME: [number, number] = [-88, -20]; // rotation that faces South Asia

/**
 * A slowly drifting globe drawn on canvas. Bangladesh glows, the departure
 * city is pinned and arcs fly out to every destination the planner offers.
 * Drag to spin it; it eases back to Bangladesh when let go.
 */
export function Globe({ origin, destinations, className = '' }: { origin: LonLat; destinations: LonLat[]; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({ origin, destinations });
  stateRef.current = { origin, destinations };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let countries: Countries | null = null;
    let bangladesh: Countries['features'][number] | undefined;
    let raf = 0;
    let disposed = false;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rotation: [number, number] = [HOME[0], HOME[1]];
    let dragging: { x: number; y: number; r: [number, number] } | null = null;
    const start = performance.now();

    import('world-atlas/countries-110m.json').then((mod) => {
      if (disposed) return;
      const topo = (mod as unknown as { default: Parameters<typeof feature>[0] }).default ?? mod;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      countries = feature(topo as any, (topo as any).objects.countries) as unknown as Countries;
      bangladesh = countries.features.find((f) => String(f.id) === BANGLADESH_ID);
    });

    const graticule = geoGraticule10();

    function draw(now: number) {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const size = canvas.clientWidth;
      if (canvas.width !== Math.round(size * dpr)) {
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      if (!dragging) {
        const drift = reduceMotion ? 0 : Math.sin((now - start) / 6000) * 14;
        rotation[0] += (HOME[0] + drift - rotation[0]) * 0.04;
        rotation[1] += (HOME[1] - rotation[1]) * 0.04;
      }

      const r = size / 2 - 8;
      const projection = geoOrthographic().scale(r).translate([size / 2, size / 2]).rotate(rotation).clipAngle(90).precision(0.6);
      const path = geoPath(projection, ctx);

      // sphere
      const sphereGrad = ctx.createRadialGradient(size * 0.38, size * 0.32, r * 0.1, size / 2, size / 2, r);
      sphereGrad.addColorStop(0, '#1e293b');
      sphereGrad.addColorStop(1, '#020617');
      ctx.beginPath();
      path({ type: 'Sphere' });
      ctx.fillStyle = sphereGrad;
      ctx.fill();

      ctx.beginPath();
      path(graticule);
      ctx.strokeStyle = 'rgba(148,163,184,0.08)';
      ctx.lineWidth = 0.6;
      ctx.stroke();

      if (countries) {
        ctx.beginPath();
        path(countries);
        ctx.fillStyle = '#334155';
        ctx.fill();
        ctx.strokeStyle = 'rgba(148,163,184,0.35)';
        ctx.lineWidth = 0.5;
        ctx.stroke();
      }

      if (bangladesh) {
        ctx.save();
        ctx.shadowColor = 'rgba(245,158,11,0.9)';
        ctx.shadowBlur = 18;
        ctx.beginPath();
        path(bangladesh);
        ctx.fillStyle = 'rgba(245,158,11,0.55)';
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();

        const c = projection(geoCentroid(bangladesh as GeoPermissibleObjects));
        if (c) {
          ctx.font = '600 11px system-ui, sans-serif';
          ctx.fillStyle = '#fde68a';
          ctx.fillText('BANGLADESH', c[0] + 14, c[1] - 10);
        }
      }

      // arcs to destinations
      const { origin: o, destinations: ds } = stateRef.current;
      const phase = reduceMotion ? 1 : ((now - start) / 2200) % 1;
      for (const d of ds) {
        const interp = geoInterpolate(o, d);
        const steps = 24;
        const coords: [number, number][] = [];
        const upto = reduceMotion ? steps : Math.max(2, Math.round(steps * Math.min(1, phase * 1.6)));
        for (let i = 0; i <= upto; i++) coords.push(interp(i / steps));
        ctx.beginPath();
        path({ type: 'LineString', coordinates: coords });
        ctx.strokeStyle = 'rgba(56,189,248,0.75)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        const p = projection(d);
        if (p && isVisible(rotation, d)) {
          ctx.beginPath();
          ctx.arc(p[0], p[1], 2.6, 0, Math.PI * 2);
          ctx.fillStyle = '#38bdf8';
          ctx.fill();
        }
      }

      // origin pin with a pulse
      const op = projection(o);
      if (op && isVisible(rotation, o)) {
        const pulse = reduceMotion ? 0 : ((now - start) / 1400) % 1;
        ctx.beginPath();
        ctx.arc(op[0], op[1], 4 + pulse * 12, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(251,191,36,${0.8 * (1 - pulse)})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(op[0], op[1], 4, 0, Math.PI * 2);
        ctx.fillStyle = '#fbbf24';
        ctx.fill();
      }

      // rim light
      ctx.beginPath();
      path({ type: 'Sphere' });
      ctx.strokeStyle = 'rgba(125,211,252,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);

    const onDown = (e: PointerEvent) => {
      dragging = { x: e.clientX, y: e.clientY, r: [rotation[0], rotation[1]] };
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      rotation[0] = dragging.r[0] + (e.clientX - dragging.x) * 0.35;
      rotation[1] = Math.max(-60, Math.min(60, dragging.r[1] - (e.clientY - dragging.y) * 0.35));
    };
    const onUp = () => {
      dragging = null;
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, []);

  return <canvas ref={canvasRef} className={`aspect-square w-full cursor-grab touch-pan-y active:cursor-grabbing ${className}`} aria-label="Globe showing Bangladesh and trip destinations" role="img" />;
}

/** A point is on the visible hemisphere when it is within 90° of the view centre. */
function isVisible(rotation: [number, number], [lon, lat]: LonLat) {
  const toRad = Math.PI / 180;
  const cLon = -rotation[0] * toRad;
  const cLat = -rotation[1] * toRad;
  const cos = Math.sin(cLat) * Math.sin(lat * toRad) + Math.cos(cLat) * Math.cos(lat * toRad) * Math.cos(lon * toRad - cLon);
  return cos > 0;
}
