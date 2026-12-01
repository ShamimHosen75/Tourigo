'use client';

import { useEffect, useState } from 'react';
import type { LonLat } from '@/lib/tripFinder';

type Forecast = {
  temp: number;
  code: number;
  wind: number;
  humidity: number;
  days: { date: string; code: number; max: number; min: number }[];
};

const codeInfo = (c: number): [string, string] => {
  if (c === 0) return ['☀️', 'Clear sky'];
  if (c <= 2) return ['🌤️', 'Mostly clear'];
  if (c === 3) return ['☁️', 'Cloudy'];
  if (c <= 48) return ['🌫️', 'Foggy'];
  if (c <= 57) return ['🌦️', 'Drizzle'];
  if (c <= 67) return ['🌧️', 'Rain'];
  if (c <= 77) return ['🌨️', 'Snow'];
  if (c <= 82) return ['🌧️', 'Showers'];
  if (c <= 86) return ['🌨️', 'Snow showers'];
  return ['⛈️', 'Thunderstorms'];
};

const cache = new Map<string, Forecast>();

/** Live weather and a 7-day forecast from Open-Meteo (free, no key). Hidden if the request fails. */
export function Weather({ coords, place }: { coords: LonLat; place: string }) {
  const key = coords.join(',');
  const [data, setData] = useState<Forecast | null>(cache.get(key) ?? null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (cache.has(key)) {
      setData(cache.get(key)!);
      return;
    }
    setData(null);
    setFailed(false);
    const ctrl = new AbortController();
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords[1]}&longitude=${coords[0]}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=7`;
    fetch(url, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((j) => {
        const f: Forecast = {
          temp: Math.round(j.current.temperature_2m),
          code: j.current.weather_code,
          wind: Math.round(j.current.wind_speed_10m),
          humidity: Math.round(j.current.relative_humidity_2m),
          days: (j.daily.time as string[]).map((date, i) => ({ date, code: j.daily.weather_code[i], max: Math.round(j.daily.temperature_2m_max[i]), min: Math.round(j.daily.temperature_2m_min[i]) })),
        };
        cache.set(key, f);
        setData(f);
      })
      .catch((e) => {
        if (e?.name !== 'AbortError') setFailed(true);
      });
    return () => ctrl.abort();
  }, [key, coords]);

  if (failed) return null;
  const heading = <h4 className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">Weather</h4>;
  if (!data)
    return (
      <div className="mt-5">
        {heading}
        <div className="h-36 animate-pulse rounded-2xl bg-white/5" />
      </div>
    );

  const [icon, label] = codeInfo(data.code);
  return (
    <div className="mt-5">
    {heading}
    <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-sky-500/10 to-transparent p-3">
      <div className="flex items-center gap-3">
        <span className="text-3xl" aria-hidden>
          {icon}
        </span>
        <div>
          <p className="font-display text-2xl font-extrabold leading-none">{data.temp}°C</p>
          <p className="mt-1 text-[11px] font-semibold text-zinc-300">Weather now in {place}</p>
          <p className="text-[10px] text-zinc-500">
            {label} · wind {data.wind} km/h · humidity {data.humidity}%
          </p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {data.days.map((d, i) => {
          const day = new Date(`${d.date}T00:00:00`);
          return (
            <div key={d.date} className="rounded-lg bg-white/[0.04] py-1.5">
              <p className="text-[9px] font-bold text-zinc-400">{i === 0 ? 'Today' : day.toLocaleDateString('en-US', { weekday: 'short' })}</p>
              <p className="text-sm" aria-hidden>
                {codeInfo(d.code)[0]}
              </p>
              <p className="text-[10px] font-bold">{d.max}°</p>
              <p className="text-[9px] text-zinc-500">{d.min}°</p>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-[9px] text-zinc-500">Live 7-day forecast · data: Open-Meteo</p>
    </div>
    </div>
  );
}
