// The outside weather service: OpenWeatherMap, called only from this server.
// Its key lives in the server's environment (OPENWEATHER_API_KEY) and is never sent to the
// browser, never put in a response, and never logged: request URLs contain it, so they aren't logged.
import type { Weather } from '@code-vault/shared';

const BASE = 'https://api.openweathermap.org';
const TIMEOUT_MS = 8_000;
/** Weather barely changes in 10 minutes. */
const CACHE_MS = 10 * 60 * 1000;
const CACHE_MAX = 500;

/** Thrown whenever the weather service can't be used. Its message is safe to show to people. */
export class WeatherUnavailableError extends Error {
  constructor() {
    super('Weather is unavailable right now. Please try again later.');
    this.name = 'WeatherUnavailableError';
  }
}

/** A matched place, as saved on the user. */
export type Place = { name: string; region?: string; country?: string; lat: number; lon: number };

async function callOpenWeather(path: string, params: Record<string, string>): Promise<unknown> {
  const key = process.env.OPENWEATHER_API_KEY;
  if (!key) {
    console.error('Weather: OPENWEATHER_API_KEY is not set');
    throw new WeatherUnavailableError();
  }
  const url = `${BASE}${path}?${new URLSearchParams({ ...params, appid: key })}`;

  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    // A timeout or network failure. Only the kind of error is logged: the URL holds the key.
    console.error(`Weather: request to ${path} failed (${(err as Error).name})`);
    throw new WeatherUnavailableError();
  }
  if (!res.ok) {
    // 401 here means the key is wrong or not active yet (new keys can take a couple of hours).
    console.error(`Weather: ${path} answered ${res.status}`);
    throw new WeatherUnavailableError();
  }
  try {
    return await res.json();
  } catch {
    console.error(`Weather: ${path} sent a response that isn't JSON`);
    throw new WeatherUnavailableError();
  }
}

/** Turns "Austin, TX, US" into the one place that matches best, or null if nothing does. */
export async function findCity(text: string): Promise<Place | null> {
  const places = await callOpenWeather('/geo/1.0/direct', { q: text, limit: '1' });
  const place = Array.isArray(places) ? (places[0] as Record<string, unknown> | undefined) : undefined;
  if (!place || typeof place.lat !== 'number' || typeof place.lon !== 'number') return null;
  return {
    name: String(place.name ?? text).slice(0, 100),
    ...(typeof place.state === 'string' ? { region: place.state.slice(0, 100) } : {}),
    ...(typeof place.country === 'string' ? { country: place.country.slice(0, 2) } : {}),
    lat: place.lat,
    lon: place.lon,
  };
}

type Reading = Omit<Weather, 'location'>;

// One cache for everyone, keyed by rounded coordinates: two people in the same city share it.
const cache = new Map<string, { at: number; reading: Reading }>();

/** For tests, which change what the weather service "answers". */
export function clearWeatherCache() {
  cache.clear();
}

const toC = (f: number) => Math.round(((f - 32) * 5) / 9);

/** The current weather at a saved place, in both °F and °C. */
export async function currentWeather(place: { lat: number; lon: number }): Promise<Reading> {
  const cacheKey = `${place.lat.toFixed(2)},${place.lon.toFixed(2)}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.reading;

  const data = (await callOpenWeather('/data/2.5/weather', {
    lat: String(place.lat),
    lon: String(place.lon),
    units: 'imperial',
  })) as {
    main?: { temp?: unknown; feels_like?: unknown; humidity?: unknown };
    weather?: { main?: unknown; description?: unknown; icon?: unknown }[];
    wind?: { speed?: unknown };
    dt?: unknown;
  } | null;

  const temp = data?.main?.temp;
  if (typeof temp !== 'number') {
    console.error('Weather: the answer did not have the expected shape');
    throw new WeatherUnavailableError();
  }
  const feels = typeof data!.main!.feels_like === 'number' ? data!.main!.feels_like : temp;
  const condition = data!.weather?.[0] ?? {};

  // Only these fields are passed on: nothing else from the outside service reaches the browser.
  const reading: Reading = {
    tempF: Math.round(temp),
    tempC: toC(temp),
    feelsLikeF: Math.round(feels),
    feelsLikeC: toC(feels),
    condition: String(condition.main ?? 'Unknown'),
    description: String(condition.description ?? ''),
    isDay: String(condition.icon ?? '').endsWith('d'),
    humidity: typeof data!.main!.humidity === 'number' ? data!.main!.humidity : null,
    windMph: typeof data!.wind?.speed === 'number' ? Math.round(data!.wind.speed) : null,
    observedAt: typeof data!.dt === 'number' ? new Date(data!.dt * 1000).toISOString() : null,
  };

  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!); // drop the oldest
  cache.set(cacheKey, { at: Date.now(), reading });
  return reading;
}
