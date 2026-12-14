import { Router, type Response } from 'express';
import { citySchema, type WeatherLocation } from '@code-vault/shared';
import { User } from '../models/index.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { cityLookupLimit, weatherLimit } from '../middleware/rateLimits.js';
import { validate } from '../lib/validate.js';
import { currentWeather, findCity, WeatherUnavailableError } from '../lib/weather.js';

// /api/weather: see docs/api-design.md, "Weather". Every route needs a login, and works on the
// caller's own saved city. Every call to the weather service happens on this server.
export const weatherRouter = Router();
weatherRouter.use(requireAuth);

type SavedLocation = { name: string; region?: string | null; country?: string | null } | null | undefined;

/** The saved place as the browser sees it: no coordinates. */
const toLocation = (loc: SavedLocation): WeatherLocation | null =>
  loc ? { name: loc.name, region: loc.region ?? null, country: loc.country ?? null } : null;

/** The weather service is down, slow or refusing: a 503 with a message people can read. */
async function orUnavailable(res: Response, work: () => Promise<void>) {
  try {
    await work();
  } catch (err) {
    if (!(err instanceof WeatherUnavailableError)) throw err;
    res.status(503).json({ error: err.message });
  }
}

/** A valid token for an account that no longer exists. */
const goneAccount = (res: Response) => res.status(401).json({ error: 'Invalid token' });

// GET /api/weather/location: my saved city, or null.
weatherRouter.get('/location', async (req, res) => {
  const user = await User.findById(req.user!.id).select('location');
  if (!user) return void goneAccount(res);
  res.json({ location: toLocation(user.location) });
});

// PUT /api/weather/location { city }: look the city up, then save the place that matched,
// so a typo is never stored.
weatherRouter.put('/location', cityLookupLimit, async (req, res) => {
  const input = validate(citySchema, req.body);
  if (!input.ok) {
    res.status(400).json({ error: input.error });
    return;
  }
  await orUnavailable(res, async () => {
    const place = await findCity(input.data.city);
    if (!place) {
      res.status(400).json({ error: 'City not found. Try adding the country, like "Paris, FR".' });
      return;
    }
    const user = await User.findByIdAndUpdate(req.user!.id, { location: place }, { returnDocument: 'after', runValidators: true }).select(
      'location',
    );
    if (!user) return void goneAccount(res);
    res.json({ location: toLocation(user.location) });
  });
});

// DELETE /api/weather/location: stop showing weather.
weatherRouter.delete('/location', async (req, res) => {
  await User.updateOne({ _id: req.user!.id }, { $unset: { location: 1 } });
  res.json({ location: null });
});

// GET /api/weather: the current weather for my saved city (cached for 10 minutes).
weatherRouter.get('/', weatherLimit, async (req, res) => {
  const user = await User.findById(req.user!.id).select('location');
  if (!user) return void goneAccount(res);
  const location = user.location;
  if (!location) {
    res.status(404).json({ error: 'No city set. Choose one in Settings.' });
    return;
  }
  await orUnavailable(res, async () => {
    const reading = await currentWeather(location);
    res.json({ location: toLocation(location), ...reading });
  });
});
