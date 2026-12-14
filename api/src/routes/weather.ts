import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { cityLookupLimit, weatherLimit } from '../middleware/rateLimits.js';
import { notImplemented } from './notImplemented.js';

// /api/weather: see docs/api-design.md, "Weather". Every route needs a login.
export const weatherRouter = Router();
weatherRouter.use(requireAuth);

weatherRouter.get('/location', notImplemented);
weatherRouter.put('/location', cityLookupLimit, notImplemented);
weatherRouter.delete('/location', notImplemented);
weatherRouter.get('/', weatherLimit, notImplemented);
