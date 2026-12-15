import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/index.js';
import { clearWeatherCache, withUsCountry } from '../src/lib/weather.js';
import { clearTestDb, connectTestDb, disconnectTestDb } from './testDb.js';
import { signUp } from './helpers.js';

const app = createApp({ clientUrls: ['http://localhost:3000'] });
const FAKE_KEY = 'test-key-0123456789abcdef';
const UNAVAILABLE = { error: 'Weather is unavailable right now. Please try again later.' };

// The weather service is never really called: fetch is replaced by a fake that answers like
// OpenWeatherMap. supertest doesn't use fetch, so requests to our own API are unaffected.
const AUSTIN = { name: 'Austin', state: 'Texas', country: 'US', lat: 30.2672, lon: -97.7431 };
const READING = {
  main: { temp: 71.6, feels_like: 69.8, humidity: 48 },
  weather: [{ main: 'Clouds', description: 'scattered clouds', icon: '03d' }],
  wind: { speed: 9.2 },
  dt: 1_797_000_000,
  // Extra fields the service sends that must never reach the browser.
  coord: { lat: 30.27, lon: -97.74 },
  id: 4671654,
};

type Answer = { status?: number; body?: unknown; fail?: boolean };
let geoAnswer: Answer;
let weatherAnswer: Answer;
let fetchMock: ReturnType<typeof vi.fn>;

function fakeResponse({ status = 200, body, fail }: Answer) {
  if (fail) return Promise.reject(Object.assign(new Error('timeout'), { name: 'TimeoutError' }));
  return Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
}

beforeAll(connectTestDb);
beforeEach(async () => {
  await clearTestDb();
  clearWeatherCache();
  vi.stubEnv('OPENWEATHER_API_KEY', FAKE_KEY);
  geoAnswer = { body: [AUSTIN] };
  weatherAnswer = { body: READING };
  fetchMock = vi.fn((url: string) => fakeResponse(String(url).includes('/geo/') ? geoAnswer : weatherAnswer));
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
afterAll(disconnectTestDb);

const setCity = (auth: string, body: unknown) => request(app).put('/api/weather/location').set('Authorization', auth).send(body as object);
const getLocation = (auth: string) => request(app).get('/api/weather/location').set('Authorization', auth);
const getWeather = (auth: string) => request(app).get('/api/weather').set('Authorization', auth);

describe('the city', () => {
  it('no city yet: location is null', async () => {
    const { auth } = await signUp(app, 'Sam');
    const res = await getLocation(auth);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ location: null });
  });

  it('PUT looks the city up and saves the place that matched (no coordinates sent back)', async () => {
    const { auth, user } = await signUp(app, 'Sam');
    const res = await setCity(auth, { city: '  austin,   tx ' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ location: { name: 'Austin', region: 'Texas', country: 'US' } });

    // What was looked up: the tidied text, with the key added on the server.
    const url = new URL(String(fetchMock.mock.calls[0]![0]));
    expect(url.pathname).toBe('/geo/1.0/direct');
    expect(url.searchParams.get('q')).toBe('austin, tx');
    expect(url.searchParams.get('appid')).toBe(FAKE_KEY);

    expect(await getLocation(auth).then((r) => r.body)).toEqual({ location: { name: 'Austin', region: 'Texas', country: 'US' } });
    const saved = await User.findById(user.id).select('location');
    expect(saved?.location).toMatchObject({ lat: 30.2672, lon: -97.7431 });
  });

  it('a place with no region or country', async () => {
    const { auth } = await signUp(app, 'Sam');
    geoAnswer = { body: [{ name: 'Somewhere', lat: 1, lon: 2 }] };
    const res = await setCity(auth, { city: 'Somewhere' });
    expect(res.body).toEqual({ location: { name: 'Somewhere', region: null, country: null } });
  });

  it.each([
    ['no city', {}, 'Type a city, like "Austin, TX, US"'],
    ['only spaces', { city: '   ' }, 'Type a city, like "Austin, TX, US"'],
    ['not text', { city: { $ne: null } }, 'Type a city, like "Austin, TX, US"'],
    ['101 characters', { city: 'a'.repeat(101) }, 'City must be 100 characters or fewer'],
    ['symbols', { city: 'Austin<script>' }, 'City can only contain letters, spaces, commas, periods, hyphens and apostrophes'],
    ['digits', { city: '12345' }, 'City can only contain letters, spaces, commas, periods, hyphens and apostrophes'],
  ])('%s: 400, and the weather service is never called', async (_, body, message) => {
    const { auth } = await signUp(app, 'Sam');
    const res = await setCity(auth, body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: message });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("allows real place names: São Paulo, St. John's, Winston-Salem", async () => {
    const { auth } = await signUp(app, 'Sam');
    for (const city of ['São Paulo, BR', "St. John's, NL, CA", 'Winston-Salem, NC, US']) {
      expect((await setCity(auth, { city })).status).toBe(200);
    }
  });

  it('a city the service does not know: 400, and the old city stays', async () => {
    const { auth } = await signUp(app, 'Sam');
    await setCity(auth, { city: 'Austin' });
    geoAnswer = { body: [] };
    const res = await setCity(auth, { city: 'Nowhereville' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'City not found. Try adding the country, like "Paris, FR".' });
    expect((await getLocation(auth)).body.location.name).toBe('Austin');
  });

  it('"City, ST" with a US state code: tries again in the US when the first search finds nothing', async () => {
    const { auth } = await signUp(app, 'Sam');
    // Like the real service: "Austin, TX" (TX read as a country) finds nothing; "Austin, TX, US" finds Austin.
    fetchMock.mockImplementation((url: string) =>
      fakeResponse(new URL(url).searchParams.get('q') === 'Austin, TX, US' ? { body: [AUSTIN] } : { body: [] }),
    );
    const res = await setCity(auth, { city: 'Austin, TX' });
    expect(res.status).toBe(200);
    expect(res.body.location).toMatchObject({ name: 'Austin', region: 'Texas', country: 'US' });
    const searched = fetchMock.mock.calls.map(([url]) => new URL(String(url)).searchParams.get('q'));
    expect(searched).toEqual(['Austin, TX', 'Austin, TX, US']);
  });

  it('searches exactly what was typed first: "Toronto, CA" stays in Canada, with one call', async () => {
    const { auth } = await signUp(app, 'Sam');
    geoAnswer = { body: [{ name: 'Toronto', state: 'Ontario', country: 'CA', lat: 43.65, lon: -79.38 }] };
    const res = await setCity(auth, { city: 'Toronto, CA' });
    expect(res.body.location).toMatchObject({ name: 'Toronto', country: 'CA' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('a state-code search found nowhere: 400 after both tries', async () => {
    const { auth } = await signUp(app, 'Sam');
    geoAnswer = { body: [] };
    const res = await setCity(auth, { city: 'Nowhereville, TX' });
    expect(res.status).toBe(400);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('only adds ", US" after a real two-letter state code', () => {
    expect(withUsCountry('Merced, CA')).toBe('Merced, CA, US');
    expect(withUsCountry('  modesto ,  ca ')).toBe('modesto, ca, US');
    expect(withUsCountry('Washington, DC')).toBe('Washington, DC, US');
    for (const text of ['Merced', 'Paris, FR', 'Austin, TX, US', 'London, GB', ', TX', 'Austin, Texas']) {
      expect(withUsCountry(text)).toBeNull();
    }
  });

  it('DELETE forgets the city', async () => {
    const { auth } = await signUp(app, 'Sam');
    await setCity(auth, { city: 'Austin' });
    const res = await request(app).delete('/api/weather/location').set('Authorization', auth);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ location: null });
    expect((await getLocation(auth)).body).toEqual({ location: null });
  });

  it("another account's city is its own", async () => {
    const a = await signUp(app, 'A');
    const b = await signUp(app, 'B');
    await setCity(a.auth, { city: 'Austin' });
    expect((await getLocation(b.auth)).body).toEqual({ location: null });
    await request(app).delete('/api/weather/location').set('Authorization', b.auth);
    expect((await getLocation(a.auth)).body.location.name).toBe('Austin');
  });
});

describe('GET /api/weather', () => {
  it('no city set: 404', async () => {
    const { auth } = await signUp(app, 'Sam');
    const res = await getWeather(auth);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'No city set. Choose one in Settings.' });
  });

  it('the current weather in °F and °C, and nothing else from the service', async () => {
    const { auth } = await signUp(app, 'Sam');
    await setCity(auth, { city: 'Austin' });
    const res = await getWeather(auth);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      location: { name: 'Austin', region: 'Texas', country: 'US' },
      tempF: 72,
      tempC: 22,
      feelsLikeF: 70,
      feelsLikeC: 21,
      condition: 'Clouds',
      description: 'scattered clouds',
      isDay: true,
      humidity: 48,
      windMph: 9,
      observedAt: new Date(1_797_000_000 * 1000).toISOString(),
    });
    const url = new URL(String(fetchMock.mock.calls.at(-1)![0]));
    expect(url.pathname).toBe('/data/2.5/weather');
    expect(url.searchParams.get('lat')).toBe('30.2672');
  });

  it('missing extras come back as null', async () => {
    const { auth } = await signUp(app, 'Sam');
    await setCity(auth, { city: 'Austin' });
    weatherAnswer = { body: { main: { temp: 50 }, weather: [{ main: 'Clear', icon: '01n' }] } };
    const res = await getWeather(auth);
    expect(res.body).toMatchObject({ tempF: 50, feelsLikeF: 50, isDay: false, humidity: null, windMph: null, observedAt: null });
  });

  it('is cached for 10 minutes, shared by everyone in the same place', async () => {
    const a = await signUp(app, 'A');
    const b = await signUp(app, 'B');
    await setCity(a.auth, { city: 'Austin' });
    await setCity(b.auth, { city: 'Austin' });
    const before = fetchMock.mock.calls.length;
    await getWeather(a.auth);
    await getWeather(a.auth);
    await getWeather(b.auth);
    expect(fetchMock.mock.calls.length - before).toBe(1);
  });
});

describe('when the weather service fails: 503, and the key never shows', () => {
  it.each([
    ['times out', { fail: true }],
    ['refuses the key (401)', { status: 401, body: { cod: 401, message: `Invalid API key ${FAKE_KEY}` } }],
    ['is down (500)', { status: 500, body: {} }],
    ['sends something unexpected', { body: { nothing: 'useful' } }],
  ] as const)('the service %s', async (_, answer) => {
    const { auth } = await signUp(app, 'Sam');
    await setCity(auth, { city: 'Austin' });
    weatherAnswer = answer;
    const res = await getWeather(auth);
    expect(res.status).toBe(503);
    expect(res.body).toEqual(UNAVAILABLE);
    expect(res.text).not.toContain(FAKE_KEY);
    const logged = (console.error as unknown as ReturnType<typeof vi.fn>).mock.calls.flat().join(' ');
    expect(logged).not.toContain(FAKE_KEY);
  });

  it('the city lookup fails: 503', async () => {
    const { auth } = await signUp(app, 'Sam');
    geoAnswer = { status: 429, body: {} };
    const res = await setCity(auth, { city: 'Austin' });
    expect(res.status).toBe(503);
    expect(res.body).toEqual(UNAVAILABLE);
  });

  it('no key set on the server: 503, without calling the service', async () => {
    const { auth } = await signUp(app, 'Sam');
    vi.stubEnv('OPENWEATHER_API_KEY', '');
    const res = await setCity(auth, { city: 'Austin' });
    expect(res.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
